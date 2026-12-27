/**
 * Appwrite 全量导出脚本（数据迁移第一步）。
 *
 * 用法：
 *   node --env-file=.env.local scripts/export-appwrite.mjs
 *   node --env-file=.env.local scripts/export-appwrite.mjs --out=/path/to/backup
 *   node --env-file=.env.local scripts/export-appwrite.mjs --tables=members,teams
 *
 * 说明：
 * - 表清单内置，不调用 listCollections（该接口需要 collections.read scope，
 *   现有服务账号通常没有；直接按表名 listRows 即可，且更省读取额度）。
 * - 遇到 402（计费周期读取额度耗尽）立即停止，避免无谓重试继续消耗额度。
 * - 不输出任何密钥；所有结果写到本地 backup/appwrite-<timestamp>/ 目录。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Client, TablesDB, Users, Storage, Query } from 'node-appwrite';

// 37 张表：src/api.js TABLE_COLUMNS ∪ api/_lib/store.js COLUMNS
export const TABLES = [
  'app_settings', 'audit_logs', 'departments', 'event_signups', 'events',
  'feature_votes', 'feishu_event_logs', 'feishu_integrations', 'feishu_sync_logs',
  'historical_sources', 'inbox_messages', 'legacy_assets', 'member_departments',
  'member_stories', 'member_terms', 'members', 'monthly_member_records',
  'notification_logs', 'openmic_checkins', 'openmic_events', 'openmic_judges',
  'openmic_participants', 'openmic_rubrics', 'openmic_scores', 'point_appeals',
  'points_rules', 'points_transactions', 'report_reviews', 'reports',
  'reserve_volunteers', 'task_members', 'tasks', 'team_members', 'teams',
  'term_teams', 'terms', 'users',
];

const arg = (name, fallback = '') => {
  const hit = process.argv.find(a => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const flag = name => process.argv.includes(`--${name}`);

const ENDPOINT = process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const PROJECT = process.env.APPWRITE_PROJECT_ID || '6af1211f00086491c07c';
const DB = process.env.APPWRITE_DB || 'tedx_team_hub';
const KEY = process.env.APPWRITE_KEY || process.env.APPWRITE_API_KEY || '';

if (!KEY) {
  console.error('缺少 APPWRITE_KEY：请通过 --env-file=.env.local 或环境变量提供。');
  process.exit(1);
}

const client = new Client().setEndpoint(ENDPOINT).setProject(PROJECT).setKey(KEY);
client.setTimeout?.(30_000);
const tables = new TablesDB(client);
const users = new Users(client);
const storage = new Storage(client);

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
const outDir = path.resolve(arg('out', path.join('backup', `appwrite-${stamp}`)));
const tablesDir = path.join(outDir, 'tables');
fs.mkdirSync(tablesDir, { recursive: true });

const selected = arg('tables') ? arg('tables').split(',').map(s => s.trim()).filter(Boolean) : TABLES;
const unknown = selected.filter(t => !TABLES.includes(t));
if (unknown.length) {
  console.error(`未知表名：${unknown.join(', ')}`);
  process.exit(1);
}

const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const writeJson = (file, data) => {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
  return sha256(file);
};

const isQuotaError = err => err?.code === 402 || /billing cycle|resource limit/i.test(String(err?.message || ''));
const isScopeError = err => err?.code === 401 || /missing scopes/i.test(String(err?.message || ''));

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function listRows(table, pageSize = 100, max = 10_000) {
  const rows = [];
  for (let offset = 0; offset < max; offset += pageSize) {
    let res;
    try {
      res = await tables.listRows({
        databaseId: DB,
        tableId: table,
        queries: [Query.limit(pageSize), Query.offset(offset)],
      });
    } catch (err) {
      if (isQuotaError(err) || isScopeError(err)) throw err;
      // 网络抖动才重试，最多 2 次
      let last = err;
      for (let attempt = 0; attempt < 2; attempt++) {
        await sleep(500 * (attempt + 1));
        try { res = await tables.listRows({
          databaseId: DB, tableId: table,
          queries: [Query.limit(pageSize), Query.offset(offset)],
        }); last = null; break;
        } catch (e) { last = e; }
      }
      if (last) throw last;
    }
    const batch = res.rows || [];
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return rows;
}

const cleanRow = row => {
  const raw = row?.data && typeof row.data === 'object' ? { ...row.data } : { ...(row || {}) };
  Object.keys(raw).forEach(k => { if (k.startsWith('$') || k === 'data') delete raw[k]; });
  return { id: row.$id ?? row.id, ...raw };
};

async function exportUsers() {
  const all = [];
  const pageSize = 100;
  for (let offset = 0; offset < 10_000; offset += pageSize) {
    let res;
    try {
      res = await users.list([Query.limit(pageSize), Query.offset(offset)]);
    } catch {
      // 旧版 SDK / 权限差异时退回无参调用
      res = await users.list();
    }
    const batch = res.users || [];
    for (const u of batch) {
      let prefs = {};
      try { prefs = await users.getPrefs(u.$id) || {}; } catch { /* 无 prefs */ }
      all.push({
        id: u.$id,
        email: u.email,
        name: u.name,
        phone: u.phone || '',
        status: u.status,
        emailVerification: u.emailVerification,
        prefs,
        // 密码哈希不可导出：迁移到新 Auth 后需要用户重置密码
      });
    }
    if (batch.length < pageSize) break;
  }
  return all;
}

async function exportStorageMeta() {
  const buckets = [];
  try {
    const res = await storage.listBuckets();
    for (const b of res.buckets || []) {
      const files = [];
      try {
        let offset = 0;
        while (true) {
          const r = await storage.listFiles(b.$id, [Query.limit(100), Query.offset(offset)]);
          const batch = r.files || [];
          files.push(...batch.map(f => ({ id: f.$id, name: f.name, size: f.sizeOriginal, mimeType: f.mimeType, $createdAt: f.$createdAt, $updatedAt: f.$updatedAt })));
          if (batch.length < 100) break;
          offset += 100;
        }
      } catch { /* 单个桶失败不影响整体 */ }
      buckets.push({ id: b.$id, name: b.name, fileCount: files.length, files });
    }
  } catch { /* 无 storage.read 权限时跳过 */ }
  return buckets;
}

const manifest = {
  exportedAt: new Date().toISOString(),
  endpoint: ENDPOINT,
  projectId: PROJECT,
  databaseId: DB,
  tables: {},
  users: null,
  buckets: null,
  errors: [],
};

let aborted = false;
for (const table of selected) {
  try {
    const rows = await listRows(table).then(list => list.map(cleanRow));
    const file = path.join(tablesDir, `${table}.json`);
    const hash = writeJson(file, rows);
    manifest.tables[table] = { rows: rows.length, sha256: hash, file: `tables/${table}.json` };
    console.log(`✓ ${table.padEnd(24)} ${String(rows.length).padStart(5)} 行`);
  } catch (err) {
    const message = String(err?.message || err);
    manifest.errors.push({ table, code: err?.code, message });
    console.error(`✗ ${table.padEnd(24)} ${err?.code ?? ''} ${message}`);
    if (isQuotaError(err) && !flag('allow-partial')) {
      aborted = true;
      console.error('\n检测到 402 额度耗尽，已立即停止以避免继续消耗读取额度。');
      console.error('请在 Appwrite Console → Billing 查看本计费周期重置日期；额度恢复后重跑本脚本即可。');
      break;
    }
    if (isScopeError(err)) console.error(`  提示：该表可能需要额外的读取 scope，或临时升级 Appwrite 权限。`);
  }
}

if (!aborted) {
  try {
    const u = await exportUsers();
    manifest.users = { count: u.length, sha256: writeJson(path.join(outDir, 'users.json'), u), file: 'users.json' };
    console.log(`✓ ${'auth users'.padEnd(24)} ${String(u.length).padStart(5)} 人（prefs 已含，密码哈希不可导出）`);
  } catch (err) {
    manifest.errors.push({ table: 'auth_users', code: err?.code, message: String(err?.message || err) });
    console.error(`✗ auth users: ${String(err?.message || err)}`);
  }
  try {
    const b = await exportStorageMeta();
    manifest.buckets = { count: b.length, sha256: writeJson(path.join(outDir, 'buckets.json'), b), file: 'buckets.json' };
    console.log(`✓ ${'storage meta'.padEnd(24)} ${String(b.length).padStart(5)} 桶`);
  } catch (err) {
    manifest.errors.push({ table: 'storage_meta', code: err?.code, message: String(err?.message || err) });
  }
}

writeJson(path.join(outDir, 'manifest.json'), manifest);
const totalRows = Object.values(manifest.tables).reduce((s, t) => s + t.rows, 0);
console.log(`\n导出目录：${outDir}`);
console.log(`共 ${Object.keys(manifest.tables).length}/${selected.length} 张表、${totalRows} 行，错误 ${manifest.errors.length} 项。`);
if (aborted) process.exitCode = 2;
