/**
 * 开放麦（Open Mic）服务端公共逻辑。
 *
 * 角色与权限：
 * - admin：管理后台（活动、名单、评委、评分标准、评分汇总）+ 评委台（只读总览；若同时在评委名单中可打分）
 * - judge：飞书登录且命中 openmic_judges（open_id / 邮箱 / 关联成员 id 任一匹配且启用）→ 评委台 + 打分
 * - 其他登录成员：无开放麦入口
 * - 参与者：无需登录，公开签到页按名单自助签到
 *
 * 所有表只允许服务端 API Key 访问，行级权限留空，避免学生背景资料、评委邮箱被浏览器直连读取。
 */
import crypto from 'node:crypto';
import { listAll, findOne, upsert, remove } from './store.js';
import { readSession, readAppwriteSession } from './session.js';

// 开放麦所有行都不对浏览器开放（读写都由服务端带 Key 完成）。
export const LOCKED = [];

export const nowISO = () => new Date().toISOString();
export const openmicId = prefix => `${prefix}_${crypto.randomBytes(6).toString('hex')}`;

export const EVENT_STATUSES = ['draft', 'open', 'closed'];

export const DEFAULT_RUBRIC = {
  version: 'v1',
  title: '开放麦五分钟演讲评分标准',
  titleEn: 'Open Mic 5-Minute Talk Scoring Rubric',
  notePrompt: '评委备注：亮点、改进建议，以及是否推荐纳入 2027 年讲者库',
  notePromptEn: 'Judge notes: highlights, suggestions, and whether to recommend for the 2027 speaker pool',
  dimensions: [
    { key: 'content', name: '内容立意', nameEn: 'Content & Insight', desc: '主题鲜明、观点有洞察力，能回应年度主题并与观众产生真实连接', descEn: 'Clear theme, insightful point of view, relevant to the annual theme and genuinely connects with the audience', min: 0, max: 25 },
    { key: 'delivery', name: '表达呈现', nameEn: 'Delivery', desc: '语言清晰有感染力，声音与节奏掌控得当，肢体表达自然', descEn: 'Clear, engaging language; confident control of voice and pace; natural body language', min: 0, max: 25 },
    { key: 'structure', name: '结构逻辑', nameEn: 'Structure & Logic', desc: '开场有吸引力，论证层层推进，结尾收束有力，五分钟内完成完整叙事', descEn: 'Strong opening, logical progression, powerful closing; a complete story within five minutes', min: 0, max: 20 },
    { key: 'presence', name: '舞台感染力', nameEn: 'Stage Presence', desc: '自信从容，与观众有眼神和情绪互动，具备临场应变能力', descEn: 'Confident and relaxed; connects with the audience through eye contact and emotion; handles the unexpected', min: 0, max: 15 },
    { key: 'time', name: '时间管理', nameEn: 'Time Management', desc: '在五分钟时限内完整呈现，不超时、不仓促收尾', descEn: 'Delivers a complete talk within the five-minute limit, neither overtime nor rushed', min: 0, max: 15 },
  ],
};

const str = (value, max) => String(value ?? '').trim().slice(0, max);
const num = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const round1 = n => Math.round(n * 10) / 10;

/** 校验并规格化评分标准（管理员编辑 / 粘贴 JSON 替换都会走这里）。 */
export function normalizeRubric(input) {
  const errors = [];
  const raw = input && typeof input === 'object' ? input : {};
  const rawDims = Array.isArray(raw.dimensions) ? raw.dimensions : [];
  if (!rawDims.length) errors.push('至少需要一个评分维度');
  if (rawDims.length > 12) errors.push('评分维度最多 12 个');

  const usedKeys = new Set();
  const dimensions = rawDims.slice(0, 12).map((d, i) => {
    const name = str(d?.name, 60);
    if (!name) errors.push(`第 ${i + 1} 个维度缺少名称`);
    let key = str(d?.key, 24).toLowerCase();
    if (!/^[a-z][a-z0-9_]{0,23}$/.test(key) || usedKeys.has(key)) {
      let n = i + 1;
      while (usedKeys.has(`dim${n}`)) n += 1;
      key = `dim${n}`;
    }
    usedKeys.add(key);
    let min = num(d?.min, 0);
    let max = num(d?.max, 0);
    if (min < 0) { errors.push(`「${name || i + 1}」最低分不能小于 0`); min = 0; }
    if (max <= min) errors.push(`「${name || i + 1}」最高分必须大于最低分`);
    if (max > 1000) { errors.push(`「${name || i + 1}」最高分不能超过 1000`); max = 1000; }
    return {
      key,
      name,
      nameEn: str(d?.nameEn, 80) || name,
      desc: str(d?.desc, 300),
      descEn: str(d?.descEn, 300) || str(d?.desc, 300),
      min: round1(min),
      max: round1(max),
    };
  });

  const totalMax = round1(dimensions.reduce((sum, d) => sum + (Number.isFinite(d.max) ? d.max : 0), 0));
  const version = str(raw.version, 40) || 'v1';
  const rubric = {
    version,
    title: str(raw.title, 120) || DEFAULT_RUBRIC.title,
    titleEn: str(raw.titleEn, 160) || str(raw.title, 120) || DEFAULT_RUBRIC.titleEn,
    notePrompt: str(raw.notePrompt, 200) || DEFAULT_RUBRIC.notePrompt,
    notePromptEn: str(raw.notePromptEn, 260) || str(raw.notePrompt, 200) || DEFAULT_RUBRIC.notePromptEn,
    dimensions,
    totalMax,
  };
  if (JSON.stringify(rubric).length > 7800) errors.push('评分标准内容过长，请精简维度说明');
  return { rubric, errors };
}

export async function getRubric() {
  try {
    const row = await findOne('openmic_rubrics', '$id', 'current');
    if (row?.rubric_json) {
      const parsed = JSON.parse(row.rubric_json);
      const { rubric, errors } = normalizeRubric(parsed);
      if (!errors.length) return rubric;
    }
  } catch { /* 表或行缺失时回退默认标准 */ }
  return DEFAULT_RUBRIC;
}

export async function saveRubric(input, actor = '') {
  const { rubric, errors } = normalizeRubric(input);
  if (errors.length) return { ok: false, errors, rubric: null };
  await upsert('openmic_rubrics', 'current', {
    version: rubric.version,
    title: rubric.title,
    rubric_json: JSON.stringify(rubric),
    updated_at: nowISO(),
    updated_by: str(actor, 100),
  }, { permissions: LOCKED });
  return { ok: true, errors: [], rubric };
}

/** 按评分标准校验一组维度分值，返回已填分值、总分、是否完整。 */
export function gradeScore(rubric, input = {}, { requireAll = false } = {}) {
  const values = {};
  const errors = [];
  let total = 0;
  const raw = input && typeof input === 'object' ? input : {};
  for (const dim of rubric.dimensions) {
    const v = raw[dim.key];
    if (v === undefined || v === null || v === '') {
      if (requireAll) errors.push(`「${dim.name}」尚未评分`);
      continue;
    }
    const n = Number(v);
    if (!Number.isFinite(n)) { errors.push(`「${dim.name}」分值无效`); continue; }
    if (n < dim.min || n > dim.max) { errors.push(`「${dim.name}」应在 ${dim.min}–${dim.max} 分之间`); continue; }
    const value = round1(n);
    values[dim.key] = value;
    total += value;
  }
  total = round1(total);
  const complete = Object.keys(values).length === rubric.dimensions.length;
  return { values, total, complete, errors };
}

/** 同一评委对同一学生只有一条评分记录：行 id 由两者哈希得到，写入天然幂等。 */
export const scoreRowId = (judgeId, participantId) =>
  `sc_${crypto.createHash('md5').update(`${judgeId}|${participantId}`).digest('hex').slice(0, 29)}`;

export const parseScoreRow = row => {
  let scores = {};
  try { scores = row.scores_json ? JSON.parse(row.scores_json) : {}; } catch { scores = {}; }
  return {
    id: row.id,
    event_id: row.event_id,
    participant_id: row.participant_id,
    judge_id: row.judge_id,
    judge_name: row.judge_name || '',
    scores,
    total: Number(row.total) || 0,
    note: row.note || '',
    status: row.status || 'draft',
    rubric_version: row.rubric_version || '',
    created_at: row.created_at || '',
    updated_at: row.updated_at || '',
  };
};

/** 读取当前登录身份并判定开放麦权限（飞书会话与 Appwrite 邮箱会话都支持）。 */
export async function getOpenMicIdentity(req) {
  let session = readSession(req);
  let judge = null;
  if (!session) {
    try { session = await readAppwriteSession(req); } catch { session = null; }
  }
  if (!session) return { session: null, isAdmin: false, judge: null, canJudge: false, scoringJudge: null };

  const isAdmin = session.role === 'admin' || session.role === 'reviewer';
  let judges = [];
  try { judges = await listAll('openmic_judges'); } catch { judges = []; }
  const email = String(session.email || '').trim().toLowerCase();
  const openId = session.openId || session.openid || session.open_id || '';
  const sub = String(session.sub || '');
  const active = judges.filter(j => j.active !== false);
  if (active.length) {
    judge = active.find(j => (
      (openId && j.feishu_open_id && j.feishu_open_id === openId)
      || (email && j.email && String(j.email).trim().toLowerCase() === email)
      || (j.member_id && sub && j.member_id === sub)
    )) || null;
  }
  return {
    session,
    isAdmin,
    judge,
    canJudge: isAdmin || Boolean(judge),
    // 只有评委名单里的账号才能打分；管理员未入评委名单时只读总览。
    scoringJudge: judge,
  };
}

export const formatJudge = judge => (judge ? {
  id: judge.id,
  name: judge.name || '',
  email: judge.email || '',
  title: judge.title || '',
  member_id: judge.member_id || '',
  feishu_open_id: judge.feishu_open_id || '',
  active: judge.active !== false,
} : null);

/** 活动按时间倒序：优先日期新的，其次创建时间新的。 */
export const sortEventsDesc = events => [...events].sort((a, b) => {
  const ka = `${a.event_date || ''}|${a.created_at || ''}`;
  const kb = `${b.event_date || ''}|${b.created_at || ''}`;
  return kb.localeCompare(ka);
});

/** 选活动：指定 id 优先；否则优先进行中的最新活动，其次最新活动。 */
export function pickEvent(events, eventId) {
  if (eventId) return events.find(e => e.id === eventId) || null;
  const sorted = sortEventsDesc(events);
  return sorted.find(e => e.status === 'open') || sorted[0] || null;
}

export const normalizeEvent = row => ({
  id: row.id,
  title: row.title || '',
  year: Number(row.year) || null,
  event_date: row.event_date || '',
  start_time: row.start_time || '',
  venue: row.venue || '',
  status: EVENT_STATUSES.includes(row.status) ? row.status : 'draft',
  checkin_open: row.checkin_open !== false,
  description: row.description || '',
  created_at: row.created_at || '',
  created_by: row.created_by || '',
});

export const normalizeParticipant = row => ({
  id: row.id,
  event_id: row.event_id || '',
  name: row.name || '',
  english: row.english || '',
  school: row.school || '',
  grade: row.grade || '',
  batch: row.batch || '',
  phone: row.phone || '',
  topic: row.topic || '',
  background: row.background || '',
  order_no: Number.isFinite(Number(row.order_no)) && Number(row.order_no) > 0 ? Number(row.order_no) : 0,
  created_at: row.created_at || '',
});

export { remove };
