/**
 * 开放麦管理后台接口（仅管理员）
 *
 * GET  /api/openmic/admin[?event=<id>]
 *   → 活动、学生名单与签到、评委名单、评分标准、全部评分、可选成员列表
 * POST /api/openmic/admin { action, ... }
 *   saveEvent / deleteEvent / saveParticipant / deleteParticipant / importParticipants
 *   saveJudge / deleteJudge / saveRubric / defaultRubric
 *
 * 管理后台的全部写入都在服务端校验；行级权限留空，浏览器只能通过本接口访问。
 */
import { listAll, findOne, upsert, remove } from '../_lib/store.js';
import {
  LOCKED, DEFAULT_RUBRIC, EVENT_STATUSES, getOpenMicIdentity, getRubric, saveRubric,
  parseScoreRow, openmicId, nowISO, normalizeEvent, normalizeParticipant, pickEvent,
  sortEventsDesc, formatJudge, normalizeRubric,
} from '../_lib/openmic.js';

const readBody = req => {
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  return body && typeof body === 'object' ? body : null;
};

const toInt = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
};

const cleanEventInput = (input, existing = {}) => {
  const title = String(input?.title ?? '').trim().slice(0, 200);
  if (!title) return { error: '请填写活动名称' };
  const status = EVENT_STATUSES.includes(input?.status) ? input.status : 'draft';
  const date = String(input?.event_date ?? '').trim();
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: '活动日期格式应为 YYYY-MM-DD' };
  const time = String(input?.start_time ?? '').trim();
  if (time && !/^\d{1,2}:\d{2}$/.test(time)) return { error: '开始时间格式应为 HH:MM' };
  const year = input?.year === '' || input?.year === null || input?.year === undefined
    ? (date ? Number(date.slice(0, 4)) : null)
    : toInt(input.year, 0);
  return {
    data: {
      title,
      year: year && year >= 2020 && year <= 2100 ? year : undefined,
      event_date: date.slice(0, 20),
      start_time: time.slice(0, 10),
      venue: String(input?.venue ?? '').trim().slice(0, 200),
      status,
      checkin_open: input?.checkin_open !== false,
      description: String(input?.description ?? '').trim().slice(0, 2000),
      created_at: existing.created_at || nowISO(),
      created_by: existing.created_by || '',
    },
  };
};

const parseImportLines = text => {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
  const rows = [];
  const errors = [];
  lines.forEach((line, index) => {
    let cells;
    if (line.includes('\t')) cells = line.split('\t');
    else if (/[|｜]/.test(line)) cells = line.split(/[|｜]/);
    else cells = line.split(/[,，]/);
    cells = cells.map(c => String(c || '').trim());
    if (index === 0 && /^(姓名|学生姓名|name)$/i.test(cells[0] || '')) return; // 表头
    const [name, english, school, grade, topic, background, orderRaw] = cells;
    if (!name) { errors.push(`第 ${index + 1} 行缺少姓名`); return; }
    const order = toInt(orderRaw, 0);
    rows.push({
      name: name.slice(0, 100),
      english: (english || '').slice(0, 100),
      school: (school || '').slice(0, 200),
      grade: (grade || '').slice(0, 100),
      topic: (topic || '').slice(0, 300),
      background: (background || '').slice(0, 5000),
      order_no: order >= 1 && order <= 9999 ? order : 0,
    });
  });
  return { rows, errors };
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const identity = await getOpenMicIdentity(req);
  if (!identity.session) return res.status(401).json({ ok: false, error: 'UNAUTHORIZED', message: '请先登录' });
  if (!identity.isAdmin) return res.status(403).json({ ok: false, error: 'FORBIDDEN', message: '仅管理员可访问开放麦管理后台' });
  const actor = identity.session.name || identity.session.email || 'admin';

  if (req.method === 'GET') {
    try {
      const [eventRows, peopleRows, checkinRows, judgeRows, scoreRows, rubric, memberRows] = await Promise.all([
        listAll('openmic_events'),
        listAll('openmic_participants'),
        listAll('openmic_checkins'),
        listAll('openmic_judges'),
        listAll('openmic_scores'),
        getRubric(),
        listAll('members').catch(() => []),
      ]);
      const events = sortEventsDesc(eventRows.map(normalizeEvent));
      const event = pickEvent(events, String(req.query?.event || '').trim());
      const eventId = event?.id || '';
      const checkMap = new Map();
      checkinRows.filter(c => c.event_id === eventId).forEach(c => checkMap.set(c.participant_id, c.checked_at || ''));
      const participants = peopleRows
        .filter(p => p.event_id === eventId)
        .map(normalizeParticipant)
        .sort((a, b) => (a.order_no || 9999) - (b.order_no || 9999) || a.name.localeCompare(b.name, 'zh'))
        .map(p => ({ ...p, checked_in: checkMap.has(p.id), checked_at: checkMap.get(p.id) || '' }));
      const judges = judgeRows
        .map(j => ({ ...formatJudge(j), created_at: j.created_at || '' }))
        .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'zh'));
      const scores = scoreRows.filter(s => s.event_id === eventId).map(parseScoreRow);
      const members = memberRows
        .filter(m => String(m.member_status || 'active').toLowerCase() === 'active')
        .map(m => ({ id: m.id, name: m.name || '', email: m.email || '', feishu_open_id: m.feishu_open_id || '', team: m.team || '', role: m.role || '' }))
        .sort((a, b) => a.name.localeCompare(b.name, 'zh'));

      return res.status(200).json({
        ok: true, events, event, participants, judges, scores, rubric, members,
        stats: {
          total: participants.length,
          checkedIn: participants.filter(p => p.checked_in).length,
          judges: judges.filter(j => j.active).length,
          submitted: scores.filter(s => s.status === 'submitted').length,
        },
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'LOAD_FAILED', message: String(err?.message || err).slice(0, 200) });
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method not allowed' });
  const body = readBody(req);
  if (!body) return res.status(400).json({ ok: false, error: 'INVALID_BODY', message: '请求格式有误' });
  const action = String(body.action || '');

  try {
    if (action === 'defaultRubric') {
      return res.status(200).json({ ok: true, rubric: DEFAULT_RUBRIC });
    }

    if (action === 'saveEvent') {
      const input = body.event || {};
      const id = String(input.id || body.id || '').trim();
      const existing = id ? await findOne('openmic_events', '$id', id).catch(() => null) : null;
      const { data, error } = cleanEventInput(input, existing || {});
      if (error) return res.status(400).json({ ok: false, error: 'INVALID_EVENT', message: error });
      const rowId = existing ? id : (id && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(id) ? id : openmicId('ev'));
      if (!data.created_by) data.created_by = actor;
      await upsert('openmic_events', rowId, data, { permissions: LOCKED });
      return res.status(200).json({ ok: true, id: rowId, event: normalizeEvent({ id: rowId, ...data }) });
    }

    if (action === 'deleteEvent') {
      const id = String(body.id || '').trim();
      if (!id) return res.status(400).json({ ok: false, error: 'MISSING_ID', message: '缺少活动 ID' });
      const [people, checkins, scores] = await Promise.all([listAll('openmic_participants'), listAll('openmic_checkins'), listAll('openmic_scores')]);
      await Promise.all([
        ...people.filter(p => p.event_id === id).map(p => remove('openmic_participants', p.id)),
        ...checkins.filter(c => c.event_id === id).map(c => remove('openmic_checkins', c.id)),
        ...scores.filter(s => s.event_id === id).map(s => remove('openmic_scores', s.id)),
      ]);
      await remove('openmic_events', id);
      return res.status(200).json({ ok: true });
    }

    if (action === 'saveParticipant') {
      const input = body.participant || {};
      const id = String(input.id || '').trim();
      const existing = id ? await findOne('openmic_participants', '$id', id).catch(() => null) : null;
      const eventId = String(input.event_id || existing?.event_id || '').trim();
      if (!eventId) return res.status(400).json({ ok: false, error: 'MISSING_EVENT', message: '请先选择活动' });
      const event = await findOne('openmic_events', '$id', eventId).catch(() => null);
      if (!event) return res.status(404).json({ ok: false, error: 'EVENT_NOT_FOUND', message: '活动不存在' });
      const name = String(input.name ?? '').trim().slice(0, 100);
      if (!name) return res.status(400).json({ ok: false, error: 'MISSING_NAME', message: '请填写学生姓名' });
      const order = toInt(input.order_no, 0);
      const data = {
        event_id: eventId,
        name,
        english: String(input.english ?? '').trim().slice(0, 100),
        school: String(input.school ?? '').trim().slice(0, 200),
        grade: String(input.grade ?? '').trim().slice(0, 100),
        topic: String(input.topic ?? '').trim().slice(0, 300),
        background: String(input.background ?? '').trim().slice(0, 5000),
        order_no: order >= 1 && order <= 9999 ? order : undefined,
        created_at: existing?.created_at || nowISO(),
      };
      const rowId = existing ? id : openmicId('op');
      await upsert('openmic_participants', rowId, data, { permissions: LOCKED });
      return res.status(200).json({ ok: true, id: rowId, participant: normalizeParticipant({ id: rowId, ...data, order_no: data.order_no || 0 }) });
    }

    if (action === 'deleteParticipant') {
      const id = String(body.id || '').trim();
      if (!id) return res.status(400).json({ ok: false, error: 'MISSING_ID', message: '缺少学生 ID' });
      const scores = await listAll('openmic_scores').catch(() => []);
      await Promise.all([
        ...scores.filter(s => s.participant_id === id).map(s => remove('openmic_scores', s.id)),
        remove('openmic_checkins', `ci_${id}`),
      ]);
      await remove('openmic_participants', id);
      return res.status(200).json({ ok: true });
    }

    if (action === 'importParticipants') {
      const eventId = String(body.event_id || '').trim();
      if (!eventId) return res.status(400).json({ ok: false, error: 'MISSING_EVENT', message: '请先选择活动' });
      const event = await findOne('openmic_events', '$id', eventId).catch(() => null);
      if (!event) return res.status(404).json({ ok: false, error: 'EVENT_NOT_FOUND', message: '活动不存在' });
      const { rows, errors } = parseImportLines(body.text);
      if (!rows.length) return res.status(400).json({ ok: false, error: 'NO_ROWS', message: errors[0] || '没有可导入的行', errors });
      if (rows.length > 200) return res.status(400).json({ ok: false, error: 'TOO_MANY', message: '一次最多导入 200 人，请分批粘贴' });
      const existing = await listAll('openmic_participants').catch(() => []);
      const sameEvent = existing.filter(p => p.event_id === eventId);
      let nextOrder = sameEvent.reduce((max, p) => Math.max(max, toInt(p.order_no, 0)), 0) + 1;
      let imported = 0;
      for (const row of rows) {
        const order = row.order_no || nextOrder++;
        try {
          await upsert('openmic_participants', openmicId('op'), {
            event_id: eventId, ...row, order_no: order, created_at: nowISO(),
          }, { permissions: LOCKED });
          imported += 1;
        } catch (err) {
          errors.push(`「${row.name}」写入失败：${String(err?.message || err).slice(0, 80)}`);
        }
      }
      return res.status(200).json({ ok: true, imported, errors });
    }

    if (action === 'saveJudge') {
      const input = body.judge || {};
      const id = String(input.id || '').trim();
      const existing = id ? await findOne('openmic_judges', '$id', id).catch(() => null) : null;
      const name = String(input.name ?? '').trim().slice(0, 100);
      if (!name) return res.status(400).json({ ok: false, error: 'MISSING_NAME', message: '请填写评委姓名' });
      const email = String(input.email ?? '').trim().toLowerCase().slice(0, 200);
      const openId = String(input.feishu_open_id ?? '').trim().slice(0, 100);
      const memberId = String(input.member_id ?? '').trim().slice(0, 64);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ ok: false, error: 'INVALID_EMAIL', message: '飞书邮箱格式不正确' });
      }
      if (!email && !openId && !memberId) {
        return res.status(400).json({ ok: false, error: 'MISSING_IDENTITY', message: '请填写飞书邮箱或关联一位团队成员，否则评委无法登录' });
      }
      const all = await listAll('openmic_judges').catch(() => []);
      const duplicate = all.find(j => j.id !== id && (
        (email && j.email && String(j.email).toLowerCase() === email)
        || (openId && j.feishu_open_id && j.feishu_open_id === openId)
        || (memberId && j.member_id && j.member_id === memberId)
      ));
      if (duplicate) return res.status(409).json({ ok: false, error: 'DUPLICATE_JUDGE', message: `该账号已在评委名单中（${duplicate.name || '未命名'}）` });
      const data = {
        name, email, feishu_open_id: openId, member_id: memberId,
        title: String(input.title ?? '').trim().slice(0, 200),
        active: input.active === undefined ? (existing ? existing.active !== false : true) : Boolean(input.active),
        created_at: existing?.created_at || nowISO(),
      };
      const rowId = existing ? id : openmicId('oj');
      await upsert('openmic_judges', rowId, data, { permissions: LOCKED });
      return res.status(200).json({ ok: true, id: rowId, judge: { ...formatJudge({ id: rowId, ...data }), created_at: data.created_at } });
    }

    if (action === 'deleteJudge') {
      const id = String(body.id || '').trim();
      if (!id) return res.status(400).json({ ok: false, error: 'MISSING_ID', message: '缺少评委 ID' });
      await remove('openmic_judges', id);
      return res.status(200).json({ ok: true });
    }

    if (action === 'saveRubric') {
      const input = body.rubric || {};
      // 版本号留空时自动递增（v1 → v2），方便区分替换前后的评分口径。
      if (!String(input.version || '').trim()) {
        const current = await getRubric();
        const match = /^v(\d+)$/i.exec(current.version || '');
        input.version = match ? `v${Number(match[1]) + 1}` : 'v1';
      }
      const normalized = normalizeRubric(input);
      if (normalized.errors.length) {
        return res.status(400).json({ ok: false, error: 'INVALID_RUBRIC', message: normalized.errors[0], errors: normalized.errors });
      }
      const saved = await saveRubric(normalized.rubric, actor);
      if (!saved.ok) return res.status(400).json({ ok: false, error: 'INVALID_RUBRIC', message: saved.errors[0], errors: saved.errors });
      return res.status(200).json({ ok: true, rubric: saved.rubric });
    }

    return res.status(400).json({ ok: false, error: 'UNKNOWN_ACTION', message: `未知操作：${action}` });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'ADMIN_FAILED', message: String(err?.message || err).slice(0, 240) });
  }
}
