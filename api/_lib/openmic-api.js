/**
 * 开放麦 API 实现（由 /api/session 通过 Vercel rewrite 分发，避免超出 Hobby 计划的 12 个函数上限）。
 *
 * 对外路径保持不变：
 *   /api/openmic/me      → handleMe
 *   /api/openmic/checkin → handleCheckin（公开）
 *   /api/openmic/judge   → handleJudge（评委 / 管理员）
 *   /api/openmic/admin   → handleAdmin（管理员）
 */
import { listAll, findOne, upsert, remove } from './store.js';
import {
  LOCKED, DEFAULT_RUBRIC, EVENT_STATUSES, getOpenMicIdentity, getRubric, saveRubric,
  gradeScore, parseScoreRow, scoreRowId, openmicId, nowISO, formatJudge, normalizeEvent,
  normalizeParticipant, pickEvent, sortEventsDesc, normalizeRubric,
} from './openmic.js';

const readBody = req => {
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  return body && typeof body === 'object' ? body : null;
};

const toInt = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
};

/* ───────────────────────── /api/openmic/me ───────────────────────── */

async function handleMe(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'method not allowed' });
  try {
    const identity = await getOpenMicIdentity(req);
    if (!identity.session) {
      return res.status(200).json({ ok: true, authenticated: false, role: 'none', canAdmin: false, canJudge: false, canScore: false, judge: null });
    }
    return res.status(200).json({
      ok: true,
      authenticated: true,
      role: identity.isAdmin ? 'admin' : (identity.judge ? 'judge' : 'member'),
      canAdmin: identity.isAdmin,
      canJudge: identity.canJudge,
      canScore: Boolean(identity.scoringJudge),
      judge: formatJudge(identity.scoringJudge),
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err?.message || err).slice(0, 160) });
  }
}

/* ─────────────────────── /api/openmic/checkin（公开） ─────────────────────── */

const publicEvent = event => ({
  id: event.id,
  title: event.title,
  year: event.year,
  event_date: event.event_date,
  start_time: event.start_time,
  venue: event.venue,
  status: event.status,
  checkin_open: event.checkin_open,
  description: event.description,
});

const checkinRowId = participantId => `ci_${participantId}`.slice(0, 36);

// 联系电话后四位校验失败限流：同一 IP + 学生 10 分钟内最多失败 8 次，避免被枚举。
const CHECKIN_FAIL_WINDOW = 10 * 60 * 1000;
const CHECKIN_FAIL_LIMIT = 8;
const checkinFails = new Map();
const checkinFailCount = key => {
  const now = Date.now();
  const list = (checkinFails.get(key) || []).filter(ts => now - ts < CHECKIN_FAIL_WINDOW);
  if (list.length) checkinFails.set(key, list); else checkinFails.delete(key);
  if (checkinFails.size > 5000) checkinFails.clear();
  return list.length;
};
const noteCheckinFail = key => {
  const now = Date.now();
  const list = (checkinFails.get(key) || []).filter(ts => now - ts < CHECKIN_FAIL_WINDOW);
  list.push(now);
  checkinFails.set(key, list);
};
const clearCheckinFail = key => checkinFails.delete(key);

async function handleCheckin(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    try {
      const rows = await listAll('openmic_events');
      const events = rows.map(normalizeEvent);
      const wanted = String(req.query?.event || '').trim();
      const sorted = sortEventsDesc(events);
      const event = wanted ? sorted.find(e => e.id === wanted) : (sorted.find(e => e.status === 'open') || null);
      if (!event) return res.status(200).json({ ok: true, event: null, participants: [] });

      // 只有在「进行中且开放签到」时才下发名单；其余状态只回活动信息与状态说明。
      if (event.status !== 'open' || !event.checkin_open) {
        return res.status(200).json({ ok: true, event: publicEvent(event), participants: [] });
      }

      const [people, checkins] = await Promise.all([
        listAll('openmic_participants'),
        listAll('openmic_checkins'),
      ]);
      const checkedAt = new Map();
      checkins.filter(c => c.event_id === event.id).forEach(c => checkedAt.set(c.participant_id, c.checked_at || ''));
      const participants = people
        .filter(p => p.event_id === event.id)
        .map(normalizeParticipant)
        .sort((a, b) => (a.order_no || 9999) - (b.order_no || 9999) || a.name.localeCompare(b.name, 'zh'))
        .map(p => ({ id: p.id, name: p.name, checked_in: checkedAt.has(p.id) }));

      return res.status(200).json({ ok: true, event: publicEvent(event), participants });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'LOAD_FAILED', message: String(err?.message || err).slice(0, 160) });
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method not allowed' });

  const body = readBody(req);
  if (!body) return res.status(400).json({ ok: false, error: 'INVALID_BODY', message: '请求格式有误' });
  if (body.confirmed !== true) return res.status(400).json({ ok: false, error: 'NOT_CONFIRMED', message: '请先勾选确认签到' });

  const participantId = String(body.participantId || '').trim();
  if (!participantId) return res.status(400).json({ ok: false, error: 'MISSING_PARTICIPANT', message: '请选择你的姓名' });

  try {
    const eventRows = await listAll('openmic_events');
    const events = eventRows.map(normalizeEvent);
    const wanted = String(body.eventId || '').trim();
    const event = wanted
      ? events.find(e => e.id === wanted)
      : (sortEventsDesc(events).find(e => e.status === 'open') || null);
    if (!event) return res.status(404).json({ ok: false, error: 'NO_EVENT', message: '当前没有开放签到的活动' });
    if (event.status !== 'open') {
      return res.status(409).json({ ok: false, error: 'EVENT_NOT_OPEN', message: event.status === 'closed' ? '活动已结束，签到通道已关闭' : '活动尚未开始，签到通道未开放' });
    }
    if (!event.checkin_open) return res.status(409).json({ ok: false, error: 'CHECKIN_CLOSED', message: '本场签到已关闭，请联系现场工作人员' });

    const people = await listAll('openmic_participants');
    const person = people.find(p => p.id === participantId && p.event_id === event.id);
    if (!person) return res.status(404).json({ ok: false, error: 'PARTICIPANT_NOT_FOUND', message: '名单中没有找到该参与者，请联系现场工作人员' });

    const rowId = checkinRowId(participantId);
    const existing = await findOne('openmic_checkins', '$id', rowId).catch(() => null);
    if (existing) {
      return res.status(200).json({
        ok: true, already: true,
        event: { id: event.id, title: event.title },
        participant: { id: person.id, name: person.name },
        checkedAt: existing.checked_at || '',
      });
    }

    // 联系电话后四位校验：必须与报名信息中该学生的手机号一致才可继续签到。
    const last4 = String(body.phoneLast4 ?? '').replace(/\D/g, '');
    if (!/^\d{4}$/.test(last4)) {
      return res.status(400).json({ ok: false, error: 'INVALID_PHONE_LAST4', message: '请输入联系电话后四位（4 位数字）' });
    }
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
    const rateKey = `${ip}|${participantId}`;
    if (checkinFailCount(rateKey) >= CHECKIN_FAIL_LIMIT) {
      return res.status(429).json({ ok: false, error: 'TOO_MANY_ATTEMPTS', message: '后四位验证失败次数过多，请 10 分钟后再试或联系现场工作人员' });
    }
    const phoneDigits = String(person.phone || '').replace(/\D/g, '');
    if (phoneDigits.length < 4) {
      return res.status(409).json({ ok: false, error: 'PHONE_NOT_REGISTERED', message: '该同学尚未登记联系电话，请联系现场工作人员完成签到' });
    }
    if (phoneDigits.slice(-4) !== last4) {
      noteCheckinFail(rateKey);
      return res.status(400).json({ ok: false, error: 'PHONE_MISMATCH', message: '联系电话后四位不正确，请核对报名时填写的手机号' });
    }
    clearCheckinFail(rateKey);

    const checkedAt = nowISO();
    await upsert('openmic_checkins', rowId, {
      event_id: event.id,
      participant_id: participantId,
      checked_at: checkedAt,
      channel: 'self',
      operator: '',
      note: '',
    }, { permissions: LOCKED });

    return res.status(200).json({
      ok: true, already: false,
      event: { id: event.id, title: event.title },
      participant: { id: person.id, name: person.name },
      checkedAt,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'CHECKIN_FAILED', message: String(err?.message || err).slice(0, 200) });
  }
}

/* ─────────────────────── /api/openmic/judge（评委 / 管理员） ─────────────────────── */

async function handleJudge(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const identity = await getOpenMicIdentity(req);
  if (!identity.session) return res.status(401).json({ ok: false, error: 'UNAUTHORIZED', message: '请先登录' });
  if (!identity.canJudge) return res.status(403).json({ ok: false, error: 'FORBIDDEN', message: '当前账号没有开放麦评委权限' });

  if (req.method === 'GET') {
    try {
      const [eventRows, rubric] = await Promise.all([listAll('openmic_events'), getRubric()]);
      const events = sortEventsDesc(eventRows.map(normalizeEvent));
      const event = pickEvent(events, String(req.query?.event || '').trim());
      const base = {
        ok: true,
        events,
        event,
        rubric,
        isAdmin: identity.isAdmin,
        judge: formatJudge(identity.scoringJudge),
        canScore: Boolean(identity.scoringJudge),
      };
      if (!event) {
        return res.status(200).json({ ...base, participants: [], myScores: [], allScores: [], stats: { total: 0, checkedIn: 0, myScored: 0, mySubmitted: 0, myDraft: 0 } });
      }

      const [people, checkins, scoreRows] = await Promise.all([
        listAll('openmic_participants'),
        listAll('openmic_checkins'),
        listAll('openmic_scores'),
      ]);
      const checkMap = new Map();
      checkins.filter(c => c.event_id === event.id).forEach(c => checkMap.set(c.participant_id, c.checked_at || ''));
      const participants = people
        .filter(p => p.event_id === event.id)
        .map(normalizeParticipant)
        .sort((a, b) => (a.order_no || 9999) - (b.order_no || 9999) || a.name.localeCompare(b.name, 'zh'))
        .map(p => ({
          id: p.id, name: p.name, english: p.english, school: p.school, grade: p.grade, batch: p.batch,
          topic: p.topic, background: p.background, order_no: p.order_no,
          checked_in: checkMap.has(p.id),
          checked_at: checkMap.get(p.id) || '',
        }));

      const eventScores = scoreRows.filter(s => s.event_id === event.id).map(parseScoreRow);
      const myScores = identity.scoringJudge
        ? eventScores.filter(s => s.judge_id === identity.scoringJudge.id)
        : [];
      const allScores = identity.isAdmin ? eventScores : [];

      const checkedIn = participants.filter(p => p.checked_in).length;
      const stats = {
        total: participants.length,
        checkedIn,
        myScored: myScores.length,
        mySubmitted: myScores.filter(s => s.status === 'submitted').length,
        myDraft: myScores.filter(s => s.status !== 'submitted').length,
      };
      return res.status(200).json({ ...base, canScore: base.canScore && event.status !== 'draft', participants, myScores, allScores, stats });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'LOAD_FAILED', message: String(err?.message || err).slice(0, 200) });
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method not allowed' });

  const body = readBody(req);
  if (!body) return res.status(400).json({ ok: false, error: 'INVALID_BODY', message: '请求格式有误' });
  const action = String(body.action || 'saveScore');
  if (action !== 'saveScore') return res.status(400).json({ ok: false, error: 'UNKNOWN_ACTION', message: '不支持的操作' });

  if (!identity.scoringJudge) {
    return res.status(403).json({ ok: false, error: 'NOT_IN_JUDGE_LIST', message: '当前账号不在评委名单中，无法打分（管理员可在「开放麦管理 → 评委」中添加）' });
  }

  const participantId = String(body.participantId || '').trim();
  if (!participantId) return res.status(400).json({ ok: false, error: 'MISSING_PARTICIPANT', message: '缺少学生信息' });
  const submit = body.submit === true;

  try {
    const [rubric, people, eventRows] = await Promise.all([getRubric(), listAll('openmic_participants'), listAll('openmic_events')]);
    const person = people.find(p => p.id === participantId);
    if (!person) return res.status(404).json({ ok: false, error: 'PARTICIPANT_NOT_FOUND', message: '该学生不在名单中' });
    const event = eventRows.find(e => e.id === person.event_id);
    if (!event) return res.status(404).json({ ok: false, error: 'EVENT_NOT_FOUND', message: '活动不存在' });
    if (event.status === 'draft') return res.status(409).json({ ok: false, error: 'EVENT_NOT_STARTED', message: '活动尚未开始，暂不能评分' });

    const grade = gradeScore(rubric, body.scores || {}, { requireAll: submit });
    if (grade.errors.length) {
      return res.status(400).json({ ok: false, error: 'INVALID_SCORE', message: grade.errors[0], errors: grade.errors });
    }
    const note = String(body.note ?? '').trim().slice(0, 2000);
    if (!submit && !Object.keys(grade.values).length && !note) {
      return res.status(400).json({ ok: false, error: 'EMPTY_SCORE', message: '请至少填写一项评分或备注后再保存' });
    }

    const judge = identity.scoringJudge;
    const rowId = scoreRowId(judge.id, participantId);
    const existing = await findOne('openmic_scores', '$id', rowId).catch(() => null);
    const now = nowISO();
    const data = {
      event_id: event.id,
      participant_id: participantId,
      judge_id: judge.id,
      judge_name: judge.name || '',
      scores_json: JSON.stringify(grade.values),
      total: grade.total,
      note,
      status: submit ? 'submitted' : 'draft',
      rubric_version: rubric.version,
      created_at: existing?.created_at || now,
      updated_at: now,
    };
    await upsert('openmic_scores', rowId, data, { permissions: LOCKED });
    return res.status(200).json({
      ok: true,
      score: parseScoreRow({ id: rowId, ...data }),
      complete: grade.complete,
      total: grade.total,
      message: submit ? '评分已提交' : '草稿已保存',
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'SAVE_FAILED', message: String(err?.message || err).slice(0, 200) });
  }
}

/* ─────────────────────── /api/openmic/admin（仅管理员） ─────────────────────── */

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
    const [name, english, school, grade, topic, background, orderRaw, batchRaw, phoneRaw] = cells;
    if (!name) { errors.push(`第 ${index + 1} 行缺少姓名`); return; }
    const order = toInt(orderRaw, 0);
    rows.push({
      name: name.slice(0, 100),
      english: (english || '').slice(0, 100),
      school: (school || '').slice(0, 600),
      grade: (grade || '').slice(0, 100),
      batch: (batchRaw || '').slice(0, 100),
      phone: (phoneRaw || '').replace(/\D/g, '').slice(0, 30),
      topic: (topic || '').slice(0, 300),
      background: (background || '').slice(0, 5000),
      order_no: order >= 1 && order <= 9999 ? order : 0,
    });
  });
  return { rows, errors };
};

async function handleAdmin(req, res) {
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
      checkinRows.filter(c => c.event_id === eventId).forEach(c => checkMap.set(c.participant_id, c));
      const participants = peopleRows
        .filter(p => p.event_id === eventId)
        .map(normalizeParticipant)
        .sort((a, b) => (a.order_no || 9999) - (b.order_no || 9999) || a.name.localeCompare(b.name, 'zh'))
        .map(p => {
          const c = checkMap.get(p.id);
          return {
            ...p,
            checked_in: Boolean(c),
            checked_at: c?.checked_at || '',
            checkin_channel: c?.channel || '',
            checkin_operator: c?.operator || '',
            checkin_note: c?.note || '',
          };
        });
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
        school: String(input.school ?? '').trim().slice(0, 600),
        grade: String(input.grade ?? '').trim().slice(0, 100),
        batch: String(input.batch ?? '').trim().slice(0, 100),
        phone: String(input.phone ?? '').replace(/\D/g, '').slice(0, 30),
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

    if (action === 'manualCheckin') {
      const participantId = String(body.participantId || '').trim();
      if (!participantId) return res.status(400).json({ ok: false, error: 'MISSING_PARTICIPANT', message: '缺少学生信息' });
      const person = await findOne('openmic_participants', '$id', participantId).catch(() => null);
      if (!person) return res.status(404).json({ ok: false, error: 'PARTICIPANT_NOT_FOUND', message: '该学生不在名单中' });
      const rowId = checkinRowId(participantId);
      const existing = await findOne('openmic_checkins', '$id', rowId).catch(() => null);
      const note = String(body.note ?? '').trim().slice(0, 200);
      const now = nowISO();
      const data = {
        event_id: person.event_id,
        participant_id: participantId,
        checked_at: existing?.checked_at || now,
        channel: 'staff',
        operator: actor,
        note: note || existing?.note || '',
      };
      await upsert('openmic_checkins', rowId, data, { permissions: LOCKED });
      return res.status(200).json({ ok: true, already: Boolean(existing), checkedAt: data.checked_at, channel: data.channel, operator: data.operator, note: data.note });
    }

    if (action === 'undoCheckin') {
      const participantId = String(body.participantId || '').trim();
      if (!participantId) return res.status(400).json({ ok: false, error: 'MISSING_PARTICIPANT', message: '缺少学生信息' });
      await remove('openmic_checkins', checkinRowId(participantId));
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

/* ───────────────────────── 分发入口 ───────────────────────── */

export async function handleOpenMic(route, req, res) {
  const key = String(route || '').trim().toLowerCase();
  if (key === 'me') return handleMe(req, res);
  if (key === 'checkin') return handleCheckin(req, res);
  if (key === 'judge') return handleJudge(req, res);
  if (key === 'admin') return handleAdmin(req, res);
  return res.status(404).json({ ok: false, error: 'NOT_FOUND', message: '未知接口' });
}
