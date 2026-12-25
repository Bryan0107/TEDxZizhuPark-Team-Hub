import { Client, TablesDB, ID } from 'appwrite';

// Appwrite Cloud 项目位于 sgp（新加坡）区域，必须使用区域端点。
export const APPWRITE_ENDPOINT = import.meta.env.VITE_APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
export const APPWRITE_PROJECT = import.meta.env.VITE_APPWRITE_PROJECT_ID || '6af1211f00086491c07c';
export const DB = 'tedx_team_hub';

const client = new Client().setEndpoint(APPWRITE_ENDPOINT).setProject(APPWRITE_PROJECT);
export const tables = new TablesDB(client);

/* ── 全局反馈总线：让读写失败不再只停留在 console ────────────────── */
const apiListeners = new Set();
/** 订阅数据层事件：{ type:'error', message } | { type:'sync', active:boolean } */
export const subscribeApiEvents = fn => {
  apiListeners.add(fn);
  return () => apiListeners.delete(fn);
};
const emitApiEvent = event => {
  apiListeners.forEach(fn => { try { fn(event); } catch { /* 单个监听器异常不影响其他订阅者 */ } });
};
export const reportApiError = (message, meta = {}) => emitApiEvent({ type: 'error', message, ...meta });
let activeReads = 0;
const beginRead = () => { activeReads += 1; if (activeReads === 1) emitApiEvent({ type: 'sync', active: true }); };
const endRead = () => { activeReads = Math.max(0, activeReads - 1); if (activeReads === 0) emitApiEvent({ type: 'sync', active: false }); };
const TABLE_LABEL = {
  teams: '团队', members: '成员', reports: '月报', tasks: '任务', events: '活动', event_signups: '活动报名',
  points_transactions: '积分流水', point_appeals: '积分申诉', inbox_messages: '站内通知', reserve_volunteers: '后备志愿者',
  teams_members: '团队成员', monthly_member_records: '月报成员记录', app_settings: '系统设置', points_rules: '积分规则',
};
const tableLabel = table => TABLE_LABEL[table] || '数据';

/**
 * 表权限收紧到 users 之后，飞书登录的用户在 Appwrite 侧仍是匿名身份。
 * 服务端会随 /api/session 下发一个 Appwrite 会话密钥，这里挂到 SDK 上，
 * 浏览器侧的读写才具备 users 角色（详见 api/_lib/appwrite-identity.js）。
 */
export function setAppwriteSession(secret) {
  if (secret) {
    try { client.setSession(secret); } catch { /* 旧版本 SDK 不支持时保持匿名 */ }
  }
}

// 每张表允许写入的列（Appwrite TablesDB 为严格结构，传入未定义字段会报错）。
const TABLE_COLUMNS = {
  teams: ['name', 'short', 'color', 'leader', 'description', 'avatars', 'status', 'members', 'tasks', 'done', 'active', 'points', 'workload', 'feishu_open_department_id', 'feishu_department_name'],
  // 飞书字段必须参与往返写回，否则前端保存成员时会把 open_id 等抹掉，导致飞书登录匹配失败。
  members: ['name', 'english', 'email', 'avatar', 'team', 'role', 'status', 'joined', 'bio', 'points', 'monthPoints', 'totalPoints', 'tasks', 'events', 'years', 'first_join_year', 'member_status', 'public_visibility', 'authorization_status', 'introduction', 'position', 'feishu_open_id', 'feishu_union_id', 'feishu_user_id', 'nickname', 'avatar_72', 'avatar_240', 'avatar_640', 'avatar_origin', 'feishu_profile', 'feishu_departments', 'is_login_enabled', 'sync_state', 'last_sync_at'],
  reports: ['team', 'leader', 'month', 'submitted', 'status', 'summary', 'goal', 'next', 'details', 'active', 'praised_member', 'tasks', 'hours', 'points', 'year'],
  tasks: ['title', 'project', 'team', 'owner', 'collaborators', 'due', 'priority', 'type', 'status', 'importance', 'start', 'month', 'deliverable', 'link', 'note', 'progress', 'hours', 'year', 'points'],
  points_transactions: ['txid', 'member', 'team', 'type', 'source', 'date', 'status', 'reason', 'rule_id', 'report_id', 'points', 'year', 'month'],
  app_settings: ['key', 'value_zh', 'value_en'],
  points_rules: ['action', 'type', 'unit', 'scope', 'points', 'enabled', 'condition'],
  events: ['title', 'event_date', 'event_time', 'location', 'capacity', 'description', 'status', 'created_by', 'created_at', 'duration_min', 'recurrence', 'recurrence_end', 'series_id', 'occurrence_index', 'meeting_provider', 'meeting_url', 'meeting_code', 'meeting_password', 'timezone'],
  event_signups: ['event_id', 'member_id', 'member_name', 'status', 'checked_in_at', 'note', 'created_at'],
  inbox_messages: ['member', 'email', 'type', 'title', 'body', 'link', 'is_read', 'created'],
  point_appeals: ['member', 'tx_id', 'tx_source', 'points', 'reason', 'status', 'handler', 'reply', 'created', 'updated'],
  feature_votes: ['voter', 'option_key', 'option_label', 'created'],
  users: ['email', 'name', 'role', 'avatar', 'status'],
  team_members: ['member_id', 'team_id', 'is_primary', 'role'],
  task_members: ['task_id', 'member'],
  monthly_member_records: ['report_id', 'member', 'participation', 'contributions', 'personal_note', 'evaluation', 'extra', 'task_count', 'event_count', 'suggested_points', 'follow_up'],
  report_reviews: ['report_id', 'reviewer', 'action', 'comment', 'created'],
  audit_logs: ['actor', 'action', 'target', 'detail', 'created'],
  reserve_volunteers: ['name', 'english', 'email', 'phone', 'previous_team', 'years', 'availability', 'skills', 'note', 'created'],
  terms: ['term_number', 'year', 'theme_cn', 'theme_en', 'theme_keywords', 'theme_description', 'event_name', 'event_date', 'venue', 'series', 'leader', 'speaker_count', 'audience_count', 'member_count', 'cover_image', 'poster_image', 'historical_summary', 'verification_status', 'source_count', 'sort'],
  term_teams: ['term_id', 'name', 'description', 'sort_order'],
  member_terms: ['member_id', 'term_id', 'team_id', 'role', 'is_team_leader', 'participation_status', 'verification_status', 'note'],
  historical_sources: ['term_id', 'source_type', 'source_name', 'source_url', 'original_title', 'publication_date', 'extracted_content', 'verification_status', 'verified_by', 'created_at'],
  legacy_assets: ['term_id', 'member_id', 'team_id', 'asset_type', 'title', 'description', 'file_url', 'visibility', 'authorization_status', 'created_at'],
  member_stories: ['member_id', 'term_id', 'title', 'content', 'cover_image', 'submission_status', 'visibility', 'authorization_status', 'created_at'],
  // 开放麦：前端统一走 /api/openmic/*，这里登记列名便于数据备份与结构对齐。
  openmic_events: ['title', 'year', 'event_date', 'start_time', 'venue', 'status', 'checkin_open', 'description', 'created_at', 'created_by'],
  openmic_participants: ['event_id', 'name', 'english', 'school', 'grade', 'batch', 'phone', 'topic', 'background', 'order_no', 'created_at'],
  openmic_checkins: ['event_id', 'participant_id', 'checked_at', 'channel', 'operator', 'note'],
  openmic_judges: ['name', 'email', 'feishu_open_id', 'member_id', 'title', 'active', 'created_at'],
  openmic_scores: ['event_id', 'participant_id', 'judge_id', 'judge_name', 'scores_json', 'total', 'note', 'status', 'rubric_version', 'created_at', 'updated_at'],
  openmic_rubrics: ['version', 'title', 'rubric_json', 'updated_at', 'updated_by'],
};

// 前端表单字段 → 数据库列的映射。
const ALIASES = {
  tasks: { description: 'note' },
  reports: { unfinished: 'details', problems: 'details', support: 'details', achievement: 'details', cross_team: 'details', org_issues: 'details', suggestions: 'details' },
};

// 数组字段在数据库中以 JSON 字符串存储。
const JSON_FIELDS = { teams: ['avatars'], tasks: ['collaborators'] };

const REQUIRED_DEFAULTS = {
  reports: { month: '2026年11月', year: 2026, status: '未开始' },
  tasks: { status: '未开始', priority: '普通', year: 2026 },
  members: { status: '正常', role: '成员' },
  teams: { status: '未开始' },
  points_transactions: { status: '已入账', year: 2026, month: 11 },
};

const cleanRow = (row, table) => {
  // Web SDK 返回扁平结构，控制台 API 返回 { data: {...} } 嵌套结构，两者都要兼容。
  const raw = row && typeof row.data === 'object' && row.data !== null ? { ...row.data } : { ...(row || {}) };
  Object.keys(raw).forEach(key => { if (key.startsWith('$') || key === 'data') delete raw[key]; });
  (JSON_FIELDS[table] || []).forEach(key => {
    if (typeof raw[key] === 'string' && raw[key]) {
      try { raw[key] = JSON.parse(raw[key]); } catch { raw[key] = []; }
    }
  });
  return { id: row?.$id ?? row?.id ?? ID.unique(), ...raw };
};

export async function fetchTable(table) {
  // Appwrite 列表接口默认只返回 25 条，需要显式分页拉全量。
  const pageSize = 100;
  const all = [];
  beginRead();
  try {
    for (let offset = 0; offset < 5000; offset += pageSize) {
      const res = await tables.listRows({
        databaseId: DB,
        tableId: table,
        queries: [
          JSON.stringify({ method: 'limit', values: [pageSize] }),
          JSON.stringify({ method: 'offset', values: [offset] }),
        ],
      });
      const rows = res.rows || [];
      all.push(...rows);
      if (rows.length < pageSize) break;
    }
    return all.map(row => cleanRow(row, table));
  } finally {
    endRead();
  }
}

const encodeRow = (table, item, rowId) => {
  const allowed = TABLE_COLUMNS[table] || [];
  const aliases = ALIASES[table] || {};
  const data = { ...(REQUIRED_DEFAULTS[table] || {}) };
  Object.entries(item || {}).forEach(([key, value]) => {
    const column = aliases[key] || key;
    if (!allowed.includes(column) || value === undefined || value === null) return;
    // 邮箱格式列不接受空字符串；留空时省略该字段，使用列默认值。
    if (column === 'email' && typeof value === 'string' && !value.trim()) return;
    if (column === 'details' && aliases[key]) {
      // 多个长文本字段合并成一个 details JSON，避免列数超过免费档限制。
      let existing = {};
      try { existing = data.details ? JSON.parse(data.details) : {}; } catch { existing = {}; }
      data.details = JSON.stringify({ ...existing, [key]: value });
      return;
    }
    data[column] = value;
  });
  (JSON_FIELDS[table] || []).forEach(key => {
    if (Array.isArray(data[key])) data[key] = JSON.stringify(data[key]);
  });
  if (table === 'points_transactions' && !data.txid) data.txid = String(rowId);
  return data;
};

async function upsertItem(table, item) {
  const valid = typeof item.id === 'string' || typeof item.id === 'number';
  const candidate = valid ? String(item.id) : '';
  const rowId = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(candidate) ? candidate : ID.unique();
  const data = encodeRow(table, item, rowId);
  // 显式赋予行级权限，避免不同登录账号创建的行只对创建者可见/可改。
  // 注意：必须是 users，不能是 any —— any 等于把匿名访问者也算进来（曾导致成员表匿名可读）。
  const permissions = ['read("users")', 'update("users")', 'delete("users")'];
  try {
    await tables.upsertRow({ databaseId: DB, tableId: table, rowId, data, permissions });
  } catch (err) {
    // 兜底顺序：先 PATCH 更新（行多半已存在），再 CREATE（新行）。
    // 直接 create 会在已存在的行上报 “already exists”，把真正的错误盖掉。
    try {
      await tables.updateRow({ databaseId: DB, tableId: table, rowId, data, permissions });
    } catch (updateErr) {
      try { await tables.createRow({ databaseId: DB, tableId: table, rowId, data, permissions }); }
      catch (createErr) {
        const composed = new Error(`${err?.message || err} | update: ${updateErr?.message || updateErr} | create: ${createErr?.message || createErr}`);
        composed.code = createErr?.code || updateErr?.code || err?.code;
        reportApiError(`「${tableLabel(table)}」保存失败，请检查网络后重试；若仍失败请联系管理员。`, { table, code: composed.code });
        throw composed;
      }
    }
  }
  return { ...item, id: rowId };
}

// 只做增量写入，不删除云端其他行 —— 避免多组长并发填报时互相覆盖数据。
export async function syncTable(table, items) {
  // 限并发：一次几十条并发容易触发 429，分 5 条一批更稳。
  const results = [];
  for (let i = 0; i < items.length; i += 5) {
    const chunk = items.slice(i, i + 5);
    results.push(...await Promise.allSettled(chunk.map(item => upsertItem(table, item))));
  }
  const failed = results.filter(r => r.status === 'rejected');
  if (failed.length) {
    console.warn(`[Team Hub] ${table} 同步有 ${failed.length} 行失败`, failed[0].reason);
    reportApiError(`有 ${failed.length} 条「${tableLabel(table)}」未保存成功，请检查网络后重试。`, { table, failed: failed.length });
  }
  return failed.length === 0;
}

export async function removeRow(table, id) {
  try {
    await tables.deleteRow({ databaseId: DB, tableId: table, rowId: String(id) });
  } catch (err) {
    reportApiError(`删除「${tableLabel(table)}」失败，请稍后重试。`, { table });
    throw err;
  }
}

// 通用单行写入（纪念馆：届次编辑、故事投稿、授权状态等）。
export async function saveRow(table, item) {
  return upsertItem(table, item);
}

// 组织级配置：问候语模板等。
const SETTINGS_ROW = 'org_greeting';
export async function fetchSettings() {
  try {
    const rows = await fetchTable('app_settings');
    const row = rows.find(r => r.key === SETTINGS_ROW);
    return { zh: row?.value_zh || '', en: row?.value_en || '' };
  } catch {
    return { zh: '', en: '' };
  }
}

export async function saveSettings(values) {
  await upsertItem('app_settings', {
    id: SETTINGS_ROW,
    key: SETTINGS_ROW,
    value_zh: values.zh || '',
    value_en: values.en || '',
  });
  return values;
}

// 通用键值配置：通知偏好、功能偏好等以小型 JSON 存放。
export async function fetchAppSetting(key, fallback = {}) {
  try {
    const rows = await fetchTable('app_settings');
    const row = rows.find(r => r.key === key);
    if (!row?.value_zh) return fallback;
    return { ...fallback, ...JSON.parse(row.value_zh) };
  } catch {
    return fallback;
  }
}

export async function saveAppSetting(key, value) {
  await upsertItem('app_settings', {
    id: key,
    key,
    value_zh: JSON.stringify(value),
    value_en: '',
  });
  return value;
}

// 用于「数据与备份」页的连通性自检。
export async function pingCloud() {
  const res = await tables.listRows({ databaseId: DB, tableId: 'app_settings', queries: [] });
  return { ok: true, rows: res.total ?? (res.rows || []).length, at: new Date() };
}

export async function countTable(table) {
  const rows = await fetchTable(table);
  return rows.length;
}
