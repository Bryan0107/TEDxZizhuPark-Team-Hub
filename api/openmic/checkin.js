/**
 * 参与者自助签到端（公开，无需登录）
 *
 * GET  /api/openmic/checkin[?event=<id>]
 *   → 当前签到中的活动 + 参与者名单（只给姓名、序号、是否已签到，不含学校/背景等资料）
 * POST /api/openmic/checkin { eventId, participantId, confirmed: true }
 *   → 幂等写入签到记录（同一学生重复提交只返回首次签到时间）
 *
 * 名单与签到记录都在服务端读库后裁剪字段，匿名访问者拿不到其他隐私信息。
 */
import { listAll, upsert, findOne } from '../_lib/store.js';
import {
  LOCKED, nowISO, sortEventsDesc, normalizeEvent, normalizeParticipant,
} from '../_lib/openmic.js';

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

export default async function handler(req, res) {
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
        .map(p => ({ id: p.id, name: p.name, order_no: p.order_no, checked_in: checkedAt.has(p.id) }));

      return res.status(200).json({ ok: true, event: publicEvent(event), participants });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'LOAD_FAILED', message: String(err?.message || err).slice(0, 160) });
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method not allowed' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false, error: 'INVALID_BODY', message: '请求格式有误' });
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
        participant: { id: person.id, name: person.name, order_no: Number(person.order_no) || 0 },
        checkedAt: existing.checked_at || '',
      });
    }

    const checkedAt = nowISO();
    await upsert('openmic_checkins', rowId, {
      event_id: event.id,
      participant_id: participantId,
      checked_at: checkedAt,
      channel: 'self',
      operator: '',
    }, { permissions: LOCKED });

    return res.status(200).json({
      ok: true, already: false,
      event: { id: event.id, title: event.title },
      participant: { id: person.id, name: person.name, order_no: Number(person.order_no) || 0 },
      checkedAt,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'CHECKIN_FAILED', message: String(err?.message || err).slice(0, 200) });
  }
}
