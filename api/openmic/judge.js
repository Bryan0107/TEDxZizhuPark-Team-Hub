/**
 * 评委台接口（需登录且命中评委名单；管理员可只读总览）
 *
 * GET  /api/openmic/judge[?event=<id>]
 *   → 活动、学生名单（含背景资料与实时签到状态）、当前评分标准、我的评分、管理员可见的全部评分
 * POST /api/openmic/judge
 *   { action: 'saveScore', participantId, scores: { [dimKey]: number }, note, submit }
 *   → 保存草稿 / 提交评分；总分与是否完整由服务端按当前评分标准计算，不信任前端传值
 */
import { listAll, findOne, upsert } from '../_lib/store.js';
import {
  LOCKED, getOpenMicIdentity, getRubric, gradeScore, parseScoreRow, scoreRowId,
  nowISO, formatJudge, normalizeEvent, normalizeParticipant, pickEvent, sortEventsDesc,
} from '../_lib/openmic.js';

const readBody = req => {
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  return body && typeof body === 'object' ? body : null;
};

export default async function handler(req, res) {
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
          id: p.id, name: p.name, english: p.english, school: p.school, grade: p.grade,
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
