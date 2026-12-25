/**
 * 开放麦：建表与初始评分标准。
 *
 * 用法：
 *   node --env-file=.env.local scripts/setup-openmic.mjs           # 建表 + 写入默认评分标准
 *   node --env-file=.env.local scripts/setup-openmic.mjs --demo    # 额外写入一场演示活动（测试用）
 *   node --env-file=.env.local scripts/setup-openmic.mjs --clean-demo  # 清理演示活动
 *
 * 所有开放麦表只允许服务端 API Key 访问（表级权限为空），前端一律走 /api/openmic/*。
 */
import { Client, TablesDB } from 'node-appwrite';

const endpoint = process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const project = process.env.APPWRITE_PROJECT_ID || '6af1211f00086491c07c';
const databaseId = process.env.APPWRITE_DB || 'tedx_team_hub';
const key = process.env.APPWRITE_KEY || process.env.APPWRITE_API_KEY || '';
if (!key) { console.error('缺少 APPWRITE_KEY'); process.exit(1); }

const client = new Client().setEndpoint(endpoint).setProject(project).setKey(key);
const db = new TablesDB(client);

const DEMO_EVENT_ID = 'demo_openmic';

const DEFAULT_RUBRIC = {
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

const SCHEMA = {
  openmic_events: {
    name: 'Open Mic Events',
    columns: [
      ['title', 'string', { size: 200, required: true }],
      ['year', 'integer', { required: false, min: 2020, max: 2100 }],
      ['event_date', 'string', { size: 20, required: false }],
      ['start_time', 'string', { size: 10, required: false }],
      ['venue', 'string', { size: 200, required: false }],
      ['status', 'string', { size: 20, required: false }],
      ['checkin_open', 'boolean', { required: false }],
      ['description', 'string', { size: 2000, required: false }],
      ['created_at', 'string', { size: 40, required: false }],
      ['created_by', 'string', { size: 100, required: false }],
    ],
  },
  openmic_participants: {
    name: 'Open Mic Participants',
    columns: [
      ['event_id', 'string', { size: 64, required: true }],
      ['name', 'string', { size: 100, required: true }],
      ['english', 'string', { size: 100, required: false }],
      ['school', 'string', { size: 600, required: false }],
      ['grade', 'string', { size: 100, required: false }],
      ['batch', 'string', { size: 100, required: false }],
      ['phone', 'string', { size: 30, required: false }],
      ['topic', 'string', { size: 300, required: false }],
      ['background', 'string', { size: 5000, required: false }],
      ['order_no', 'integer', { required: false, min: 1, max: 9999 }],
      ['created_at', 'string', { size: 40, required: false }],
    ],
  },
  openmic_checkins: {
    name: 'Open Mic Check-ins',
    columns: [
      ['event_id', 'string', { size: 64, required: true }],
      ['participant_id', 'string', { size: 64, required: true }],
      ['checked_at', 'string', { size: 40, required: true }],
      ['channel', 'string', { size: 20, required: false }],
      ['operator', 'string', { size: 100, required: false }],
      ['note', 'string', { size: 200, required: false }],
    ],
  },
  openmic_judges: {
    name: 'Open Mic Judges',
    columns: [
      ['name', 'string', { size: 100, required: true }],
      ['email', 'string', { size: 200, required: false }],
      ['feishu_open_id', 'string', { size: 100, required: false }],
      ['member_id', 'string', { size: 64, required: false }],
      ['title', 'string', { size: 200, required: false }],
      ['active', 'boolean', { required: false }],
      ['created_at', 'string', { size: 40, required: false }],
    ],
  },
  openmic_scores: {
    name: 'Open Mic Scores',
    columns: [
      ['event_id', 'string', { size: 64, required: true }],
      ['participant_id', 'string', { size: 64, required: true }],
      ['judge_id', 'string', { size: 64, required: true }],
      ['judge_name', 'string', { size: 100, required: false }],
      ['scores_json', 'string', { size: 4000, required: false }],
      ['total', 'float', { required: false, min: 0, max: 10000 }],
      ['note', 'string', { size: 2000, required: false }],
      ['status', 'string', { size: 20, required: false }],
      ['rubric_version', 'string', { size: 40, required: false }],
      ['created_at', 'string', { size: 40, required: false }],
      ['updated_at', 'string', { size: 40, required: false }],
    ],
  },
  openmic_rubrics: {
    name: 'Open Mic Rubrics',
    columns: [
      ['version', 'string', { size: 40, required: false }],
      ['title', 'string', { size: 200, required: false }],
      ['rubric_json', 'string', { size: 8000, required: false }],
      ['updated_at', 'string', { size: 40, required: false }],
      ['updated_by', 'string', { size: 100, required: false }],
    ],
  },
};

async function ensureTable(tableId, def) {
  try {
    await db.getTable({ databaseId, tableId });
    console.log(`  = 表已存在 ${tableId}`);
  } catch {
    await db.createTable({ databaseId, tableId, name: def.name, permissions: [], rowSecurity: false });
    console.log(`  + 创建表 ${tableId}`);
  }
}

async function ensureColumn(tableId, key, type, opts) {
  let table;
  try { table = await db.getTable({ databaseId, tableId }); } catch { table = null; }
  const exists = table?.columns?.some(c => c.key === key);
  if (exists) return;
  const common = { databaseId, tableId, key, required: Boolean(opts.required) };
  if (type === 'string') await db.createStringColumn({ ...common, size: opts.size || 255 });
  else if (type === 'integer') await db.createIntegerColumn({ ...common, min: opts.min ?? null, max: opts.max ?? null });
  else if (type === 'float') await db.createFloatColumn({ ...common, min: opts.min ?? null, max: opts.max ?? null });
  else if (type === 'boolean') await db.createBooleanColumn({ ...common, xdefault: opts.xdefault ?? false });
  console.log(`    + ${tableId}.${key} (${type})`);
}

const wait = ms => new Promise(r => setTimeout(r, ms));

async function ensureSchema() {
  console.log('检查开放麦数据表…');
  for (const [tableId, def] of Object.entries(SCHEMA)) {
    await ensureTable(tableId, def);
    for (const [key, type, opts] of def.columns) await ensureColumn(tableId, key, type, opts);
  }
  // 等列状态从 processing 变为 available
  await wait(1500);
}

async function seedRubric() {
  try {
    const row = await db.getRow({ databaseId, tableId: 'openmic_rubrics', rowId: 'current' });
    if (row?.rubric_json) { console.log('  = 评分标准已存在，跳过初始化'); return; }
  } catch { /* not exists */ }
  await db.upsertRow({
    databaseId, tableId: 'openmic_rubrics', rowId: 'current',
    data: { version: DEFAULT_RUBRIC.version, title: DEFAULT_RUBRIC.title, rubric_json: JSON.stringify(DEFAULT_RUBRIC), updated_at: new Date().toISOString(), updated_by: 'system' },
    permissions: [],
  });
  console.log('  + 写入默认评分标准 v1（5 个维度，满分 100）');
}

async function seedDemo() {
  await db.upsertRow({
    databaseId, tableId: 'openmic_events', rowId: DEMO_EVENT_ID,
    data: { title: '开放麦演示场（可删除）', year: 2027, event_date: '2026-12-28', start_time: '19:00', venue: '紫竹高新区 · 一号报告厅', status: 'open', checkin_open: true, description: '这是用于联调的演示活动，管理员可在「开放麦管理」中删除。', created_at: new Date().toISOString(), created_by: 'setup' },
    permissions: [],
  });
  const demoPeople = [
    ['demo_p1', '林知夏', 'Lin Zhixia', '华东师范大学', '大二', '把失败讲成一个好故事', '校辩论队主力，多次参与公共演讲；2026 年校级演讲比赛一等奖。推荐理由：表达有感染力，选题贴近青年成长。', 1],
    ['demo_p2', '陈一鸣', 'Chen Yiming', '上海交通大学', '大一', 'AI 时代的提问能力', '高中起参与科创竞赛，曾获全国青少年科技创新大赛二等奖；对科技伦理有持续观察。', 2],
    ['demo_p3', '周予安', 'Zhou Yuan', '紫竹双语学校', '高三', '十五分钟的城市观察', '校园电视台主播，运营个人播客 40 期；擅长用日常细节讲城市变化。', 3],
  ];
  for (const [id, name, english, school, grade, topic, background, order] of demoPeople) {
    await db.upsertRow({
      databaseId, tableId: 'openmic_participants', rowId: id,
      data: { event_id: DEMO_EVENT_ID, name, english, school, grade, topic, background, order_no: order, created_at: new Date().toISOString() },
      permissions: [],
    });
  }
  const judges = [
    ['demo_j1', '王一诺', 'yinuo.wang@example.com', '', '', '评审负责人'],
    ['demo_j2', '赵思远', 'siyuan.zhao@example.com', '', '', '内容策划'],
  ];
  for (const [id, name, email, openId, memberId, title] of judges) {
    await db.upsertRow({
      databaseId, tableId: 'openmic_judges', rowId: id,
      data: { name, email, feishu_open_id: openId, member_id: memberId, title, active: true, created_at: new Date().toISOString() },
      permissions: [],
    });
  }
  console.log('  + 写入演示活动 / 3 位参与者 / 2 位评委');
}

async function cleanDemo() {
  const ids = ['demo_openmic'];
  for (const table of ['openmic_checkins', 'openmic_scores', 'openmic_participants', 'openmic_events']) {
    try {
      const res = await db.listRows({ databaseId, tableId: table, queries: [] });
      for (const row of res.rows || []) {
        if (table === 'openmic_scores') {
          const data = row.data || row;
          if (String(data.event_id) === DEMO_EVENT_ID || String(data.participant_id).startsWith('demo_')) {
            await db.deleteRow({ databaseId, tableId: table, rowId: row.$id }).catch(() => {});
          }
        } else if (table === 'openmic_checkins') {
          const data = row.data || row;
          if (String(data.event_id) === DEMO_EVENT_ID || String(data.participant_id).startsWith('demo_')) {
            await db.deleteRow({ databaseId, tableId: table, rowId: row.$id }).catch(() => {});
          }
        } else if (row.$id.startsWith('demo_') || ids.includes(row.$id)) {
          await db.deleteRow({ databaseId, tableId: table, rowId: row.$id }).catch(() => {});
        }
      }
    } catch { /* table may not exist */ }
  }
  try {
    const res = await db.listRows({ databaseId, tableId: 'openmic_judges', queries: [] });
    for (const row of res.rows || []) {
      if (row.$id.startsWith('demo_')) await db.deleteRow({ databaseId, tableId: 'openmic_judges', rowId: row.$id }).catch(() => {});
    }
  } catch { /* ignore */ }
  console.log('  - 已清理演示数据');
}

const mode = process.argv[2] || '';
await ensureSchema();
await seedRubric();
if (mode === '--demo') await seedDemo();
if (mode === '--clean-demo') await cleanDemo();
console.log('开放麦数据表初始化完成。');
