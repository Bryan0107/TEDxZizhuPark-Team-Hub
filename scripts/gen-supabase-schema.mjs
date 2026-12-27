/**
 * 根据 src/api.js 与 api/_lib/store.js 的列白名单生成 Supabase PostgreSQL 建表 SQL。
 *
 * 用法：node scripts/gen-supabase-schema.mjs
 * 输出：scripts/supabase-schema.sql
 *
 * 设计要点：
 * - 业务列统一 TEXT：Appwrite TablesDB 中同一列可能混用数字/字符串/布尔，TEXT 保真且导入零损耗。
 * - id 保留 Appwrite 行 ID（TEXT PRIMARY KEY），保证跨系统引用（event_id / member_id 等）不变。
 * - openmic_* 六张表不给 anon/authenticated 授权，仅由服务端 service_role 访问，
 *   与当前「浏览器不直连开放麦表」的隔离口径一致。
 * - 前端直连表给 authenticated 全量读写，等价于 Appwrite 现有的 read("users")/update("users")/delete("users")；
 *   上线后可按角色进一步收紧 RLS。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const api = fs.readFileSync(path.join(root, 'src/api.js'), 'utf8');
const store = fs.readFileSync(path.join(root, 'api/_lib/store.js'), 'utf8');

const extract = source => {
  const m = source.match(/(?:const TABLE_COLUMNS|const COLUMNS) = \{([\s\S]*?)\n\};/);
  if (!m) return {};
  const out = {};
  for (const block of m[1].matchAll(/^\s{2}([a-z_][a-z0-9_]*):\s*\[([^\]]*)\]/gm)) {
    const cols = [...block[2].matchAll(/['"]([^'"]+)['"]/g)].map(x => x[1]);
    out[block[1]] = [...new Set(cols)];
  }
  return out;
};

export function getSchema() {
  const merged = {};
  for (const def of [extract(api), extract(store)]) {
    for (const [table, cols] of Object.entries(def)) {
      merged[table] = [...new Set([...(merged[table] || []), ...cols])];
    }
  }
  return merged;
}

// 公开纪念馆页面匿名读取的表（members 含敏感信息，不放行 anon，改走服务端 API 或公开视图）
export const PUBLIC_READ = new Set(['terms', 'term_teams', 'member_terms', 'historical_sources', 'legacy_assets', 'member_stories']);
export const SERVER_ONLY = new Set([
  'openmic_events', 'openmic_participants', 'openmic_checkins',
  'openmic_judges', 'openmic_scores', 'openmic_rubrics',
]);

const merged = getSchema();
const lines = [
  '-- Supabase schema for TEDxZizhuPark Team Hub',
  `-- Generated from src/api.js + api/_lib/store.js at ${new Date().toISOString()}`,
  '-- 在 Supabase SQL Editor 中整段执行；或在本地 psql 中执行。',
  '-- 导入数据见 scripts/import-supabase.mjs',
  '',
];

for (const [table, cols] of Object.entries(merged).sort(([a], [b]) => a.localeCompare(b))) {
  const columnLines = ['  id TEXT PRIMARY KEY', ...cols.map(c => `  ${c} TEXT`)];
  lines.push(`CREATE TABLE IF NOT EXISTS public.${table} (`);
  lines.push(columnLines.join(',\n'));
  lines.push(');');
  lines.push(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);

  if (SERVER_ONLY.has(table)) {
    lines.push(`-- 服务端专用：anon/authenticated 无授权，仅 service_role 可读写`);
    lines.push(`REVOKE ALL ON TABLE public.${table} FROM anon, authenticated;`);
  } else {
    const roles = PUBLIC_READ.has(table) ? 'authenticated, anon' : 'authenticated';
    lines.push(`GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.${table} TO ${roles};`);
    lines.push(`DROP POLICY IF EXISTS ${table}_read ON public.${table};`);
    lines.push(`CREATE POLICY ${table}_read ON public.${table} FOR SELECT TO ${roles} USING (true);`);
    if (PUBLIC_READ.has(table)) {
      lines.push(`-- 公开纪念馆表：写入仅限已登录用户`);
      lines.push(`DROP POLICY IF EXISTS ${table}_write ON public.${table};`);
      lines.push(`CREATE POLICY ${table}_write ON public.${table} FOR ALL TO authenticated USING (true) WITH CHECK (true);`);
    } else {
      lines.push(`DROP POLICY IF EXISTS ${table}_write ON public.${table};`);
      lines.push(`CREATE POLICY ${table}_write ON public.${table} FOR ALL TO authenticated USING (true) WITH CHECK (true);`);
    }
  }
  lines.push('');
}

const out = path.join(root, 'scripts/supabase-schema.sql');
fs.writeFileSync(out, lines.join('\n'), 'utf8');
console.log(`已生成 ${out}：${Object.keys(merged).length} 张表（服务端专用 ${SERVER_ONLY.size} 张，公开读 ${PUBLIC_READ.size} 张）`);
