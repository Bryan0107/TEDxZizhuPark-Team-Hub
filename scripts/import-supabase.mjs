/**
 * 把 scripts/export-appwrite.mjs 的导出目录导入 Supabase。
 *
 * 前置：
 *   1. 在 Supabase SQL Editor 执行 scripts/supabase-schema.sql
 *   2. 准备 SUPABASE_URL 与 SUPABASE_SERVICE_ROLE_KEY（仅服务端/本地环境变量，勿写入仓库）
 *
 * 用法：
 *   node --env-file=.env.local scripts/import-supabase.mjs --dir=backup/appwrite-20261227-xxxx \
 *     --url=https://<project>.supabase.co --key=<service_role_key>
 *
 * 说明：
 * - 业务表用 PostgREST upsert（按 id 合并），可重复执行不会重复产生行。
 * - Appwrite Auth 的密码哈希不可迁移：这里用 Admin API 建账号并把 role/team/greeting 等
 *   prefs 写入 user_metadata，不设置密码；成员通过「忘记密码」自行重设。
 * - 不打印邮箱、手机号或任何密钥。
 */
import fs from 'node:fs';
import path from 'node:path';
import { getSchema } from './gen-supabase-schema.mjs';

const arg = (name, fallback = '') => {
  const hit = process.argv.find(a => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};

const dir = path.resolve(arg('dir'));
const url = (arg('url') || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = arg('key') || process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!fs.existsSync(path.join(dir, 'manifest.json'))) {
  console.error(`找不到 ${dir}/manifest.json，请先运行 export-appwrite.mjs。`);
  process.exit(1);
}
if (!url || !key) {
  console.error('缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY。');
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const schema = getSchema();
const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  'Content-Type': 'application/json',
};

const encode = value => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return JSON.stringify(value);
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  return value;
};

async function request(apiPath, options = {}) {
  const res = await fetch(`${url}${apiPath}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} ${apiPath}: ${text.slice(0, 300)}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

let total = 0;
const failed = [];
for (const [table, meta] of Object.entries(manifest.tables || {})) {
  const allowed = schema[table];
  if (!allowed) {
    failed.push({ table, error: 'schema 中无此表，请重新生成 supabase-schema.sql' });
    console.error(`✗ ${table}: schema 中无此表`);
    continue;
  }
  const file = path.join(dir, meta.file);
  if (!fs.existsSync(file)) {
    failed.push({ table, error: '导出文件缺失' });
    console.error(`✗ ${table}: 导出文件缺失`);
    continue;
  }
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  let ok = 0;
  const batchSize = 200;
  for (let i = 0; i < rows.length; i += batchSize) {
    const payload = rows.slice(i, i + batchSize).map(row => {
      const out = {};
      for (const [k, v] of Object.entries(row)) {
        if (k === 'id' || allowed.includes(k)) out[k] = encode(v);
      }
      return out;
    });
    try {
      await request(`/rest/v1/${table}?on_conflict=id`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(payload),
      });
      ok += payload.length;
    } catch (err) {
      failed.push({ table, offset: i, error: String(err.message || err) });
      console.error(`✗ ${table} @${i}: ${String(err.message || err).slice(0, 200)}`);
      break;
    }
  }
  total += ok;
  console.log(`${ok === rows.length ? '✓' : '✗'} ${table.padEnd(24)} ${String(ok).padStart(5)}/${rows.length}`);
}

// 迁移 Auth 用户（不含密码）
const usersFile = path.join(dir, 'users.json');
let userMap = {};
if (fs.existsSync(usersFile)) {
  const appwriteUsers = JSON.parse(fs.readFileSync(usersFile, 'utf8'));
  let created = 0;
  for (const u of appwriteUsers) {
    if (!u.email) continue;
    const metadata = {
      role: u.prefs?.role || 'member',
      team: u.prefs?.team || '',
      displayName: u.prefs?.displayName || u.name || '',
      greeting: u.prefs?.greeting || '',
      greetingEn: u.prefs?.greetingEn || '',
      avatar: u.prefs?.avatar || '',
      appwrite_id: u.id,
    };
    try {
      const existing = await request(`/auth/v1/admin/users?email=${encodeURIComponent(u.email)}`);
      const hit = Array.isArray(existing) ? existing[0] : null;
      if (hit) {
        await request(`/auth/v1/admin/users/${hit.id}`, {
          method: 'PUT',
          body: JSON.stringify({ user_metadata: { ...(hit.user_metadata || {}), ...metadata } }),
        });
        userMap[u.email] = hit.id;
      } else {
        const createdUser = await request('/auth/v1/admin/users', {
          method: 'POST',
          body: JSON.stringify({
            email: u.email,
            email_confirm: true,
            user_metadata: metadata,
          }),
        });
        userMap[u.email] = createdUser?.id || '';
      }
      created += 1;
    } catch (err) {
      failed.push({ table: 'auth_users', email: u.email, error: String(err.message || err) });
      console.error(`✗ auth user: ${String(err.message || err).slice(0, 200)}`);
    }
  }
  fs.writeFileSync(path.join(dir, 'user-id-map.json'), JSON.stringify(userMap, null, 2), 'utf8');
  console.log(`✓ ${'auth users'.padEnd(24)} ${String(created).padStart(5)} 个已建/更新（无密码，需用户重设）`);
}

console.log(`\n导入完成：${total} 行业务数据，失败 ${failed.length} 项。`);
if (failed.length) {
  fs.writeFileSync(path.join(dir, 'import-errors.json'), JSON.stringify(failed, null, 2), 'utf8');
  console.error(`错误明细：${path.join(dir, 'import-errors.json')}`);
  process.exitCode = 1;
}
