-- Supabase schema for TEDxZizhuPark Team Hub
-- Generated from src/api.js + api/_lib/store.js at 2026-12-27T12:23:11.459Z
-- 在 Supabase SQL Editor 中整段执行；或在本地 psql 中执行。
-- 导入数据见 scripts/import-supabase.mjs

CREATE TABLE IF NOT EXISTS public.app_settings (
  id TEXT PRIMARY KEY,
  key TEXT,
  value_zh TEXT,
  value_en TEXT
);
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.app_settings TO authenticated;
DROP POLICY IF EXISTS app_settings_read ON public.app_settings;
CREATE POLICY app_settings_read ON public.app_settings FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS app_settings_write ON public.app_settings;
CREATE POLICY app_settings_write ON public.app_settings FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  actor TEXT,
  action TEXT,
  target TEXT,
  detail TEXT,
  created TEXT
);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.audit_logs TO authenticated;
DROP POLICY IF EXISTS audit_logs_read ON public.audit_logs;
CREATE POLICY audit_logs_read ON public.audit_logs FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS audit_logs_write ON public.audit_logs;
CREATE POLICY audit_logs_write ON public.audit_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.departments (
  id TEXT PRIMARY KEY,
  feishu_open_department_id TEXT,
  feishu_department_id TEXT,
  department_name TEXT,
  parent_department_id TEXT,
  department_leader_id TEXT,
  sort_order TEXT,
  member_count TEXT,
  status TEXT,
  last_sync_at TEXT
);
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.departments TO authenticated;
DROP POLICY IF EXISTS departments_read ON public.departments;
CREATE POLICY departments_read ON public.departments FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS departments_write ON public.departments;
CREATE POLICY departments_write ON public.departments FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.event_signups (
  id TEXT PRIMARY KEY,
  event_id TEXT,
  member_id TEXT,
  member_name TEXT,
  status TEXT,
  checked_in_at TEXT,
  note TEXT,
  created_at TEXT
);
ALTER TABLE public.event_signups ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.event_signups TO authenticated;
DROP POLICY IF EXISTS event_signups_read ON public.event_signups;
CREATE POLICY event_signups_read ON public.event_signups FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS event_signups_write ON public.event_signups;
CREATE POLICY event_signups_write ON public.event_signups FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.events (
  id TEXT PRIMARY KEY,
  title TEXT,
  event_date TEXT,
  event_time TEXT,
  location TEXT,
  capacity TEXT,
  description TEXT,
  status TEXT,
  created_by TEXT,
  created_at TEXT,
  duration_min TEXT,
  recurrence TEXT,
  recurrence_end TEXT,
  series_id TEXT,
  occurrence_index TEXT,
  meeting_provider TEXT,
  meeting_url TEXT,
  meeting_code TEXT,
  meeting_password TEXT,
  timezone TEXT
);
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.events TO authenticated;
DROP POLICY IF EXISTS events_read ON public.events;
CREATE POLICY events_read ON public.events FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS events_write ON public.events;
CREATE POLICY events_write ON public.events FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.feature_votes (
  id TEXT PRIMARY KEY,
  voter TEXT,
  option_key TEXT,
  option_label TEXT,
  created TEXT
);
ALTER TABLE public.feature_votes ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.feature_votes TO authenticated;
DROP POLICY IF EXISTS feature_votes_read ON public.feature_votes;
CREATE POLICY feature_votes_read ON public.feature_votes FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS feature_votes_write ON public.feature_votes;
CREATE POLICY feature_votes_write ON public.feature_votes FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.feishu_event_logs (
  id TEXT PRIMARY KEY,
  event_id TEXT,
  event_type TEXT,
  status TEXT,
  received_at TEXT,
  payload TEXT,
  result TEXT,
  error TEXT
);
ALTER TABLE public.feishu_event_logs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.feishu_event_logs TO authenticated;
DROP POLICY IF EXISTS feishu_event_logs_read ON public.feishu_event_logs;
CREATE POLICY feishu_event_logs_read ON public.feishu_event_logs FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS feishu_event_logs_write ON public.feishu_event_logs;
CREATE POLICY feishu_event_logs_write ON public.feishu_event_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.feishu_integrations (
  id TEXT PRIMARY KEY,
  app_id TEXT,
  app_name TEXT,
  tenant_name TEXT,
  status TEXT,
  last_check_at TEXT,
  last_sync_at TEXT,
  sync_interval TEXT,
  chat_id TEXT,
  chat_name TEXT,
  notify_members TEXT,
  notify_member_changes TEXT,
  notify_points TEXT,
  notify_workload TEXT,
  notify_events TEXT,
  notify_status TEXT,
  contact_scope_ok TEXT,
  dept_scope_ok TEXT,
  oauth_ready TEXT,
  scope_summary TEXT,
  note TEXT
);
ALTER TABLE public.feishu_integrations ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.feishu_integrations TO authenticated;
DROP POLICY IF EXISTS feishu_integrations_read ON public.feishu_integrations;
CREATE POLICY feishu_integrations_read ON public.feishu_integrations FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS feishu_integrations_write ON public.feishu_integrations;
CREATE POLICY feishu_integrations_write ON public.feishu_integrations FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.feishu_sync_logs (
  id TEXT PRIMARY KEY,
  mode TEXT,
  status TEXT,
  started_at TEXT,
  finished_at TEXT,
  duration_ms TEXT,
  total_users TEXT,
  created_count TEXT,
  updated_count TEXT,
  unchanged_count TEXT,
  pending_leave_count TEXT,
  department_count TEXT,
  failed_count TEXT,
  actor TEXT,
  error TEXT,
  detail TEXT
);
ALTER TABLE public.feishu_sync_logs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.feishu_sync_logs TO authenticated;
DROP POLICY IF EXISTS feishu_sync_logs_read ON public.feishu_sync_logs;
CREATE POLICY feishu_sync_logs_read ON public.feishu_sync_logs FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS feishu_sync_logs_write ON public.feishu_sync_logs;
CREATE POLICY feishu_sync_logs_write ON public.feishu_sync_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.historical_sources (
  id TEXT PRIMARY KEY,
  term_id TEXT,
  source_type TEXT,
  source_name TEXT,
  source_url TEXT,
  original_title TEXT,
  publication_date TEXT,
  extracted_content TEXT,
  verification_status TEXT,
  verified_by TEXT,
  created_at TEXT
);
ALTER TABLE public.historical_sources ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.historical_sources TO authenticated, anon;
DROP POLICY IF EXISTS historical_sources_read ON public.historical_sources;
CREATE POLICY historical_sources_read ON public.historical_sources FOR SELECT TO authenticated, anon USING (true);
-- 公开纪念馆表：写入仅限已登录用户
DROP POLICY IF EXISTS historical_sources_write ON public.historical_sources;
CREATE POLICY historical_sources_write ON public.historical_sources FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.inbox_messages (
  id TEXT PRIMARY KEY,
  member TEXT,
  email TEXT,
  type TEXT,
  title TEXT,
  body TEXT,
  link TEXT,
  is_read TEXT,
  created TEXT
);
ALTER TABLE public.inbox_messages ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.inbox_messages TO authenticated;
DROP POLICY IF EXISTS inbox_messages_read ON public.inbox_messages;
CREATE POLICY inbox_messages_read ON public.inbox_messages FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS inbox_messages_write ON public.inbox_messages;
CREATE POLICY inbox_messages_write ON public.inbox_messages FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.legacy_assets (
  id TEXT PRIMARY KEY,
  term_id TEXT,
  member_id TEXT,
  team_id TEXT,
  asset_type TEXT,
  title TEXT,
  description TEXT,
  file_url TEXT,
  visibility TEXT,
  authorization_status TEXT,
  created_at TEXT
);
ALTER TABLE public.legacy_assets ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.legacy_assets TO authenticated, anon;
DROP POLICY IF EXISTS legacy_assets_read ON public.legacy_assets;
CREATE POLICY legacy_assets_read ON public.legacy_assets FOR SELECT TO authenticated, anon USING (true);
-- 公开纪念馆表：写入仅限已登录用户
DROP POLICY IF EXISTS legacy_assets_write ON public.legacy_assets;
CREATE POLICY legacy_assets_write ON public.legacy_assets FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.member_departments (
  id TEXT PRIMARY KEY,
  member_id TEXT,
  feishu_open_department_id TEXT,
  department_name TEXT,
  is_primary TEXT
);
ALTER TABLE public.member_departments ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.member_departments TO authenticated;
DROP POLICY IF EXISTS member_departments_read ON public.member_departments;
CREATE POLICY member_departments_read ON public.member_departments FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS member_departments_write ON public.member_departments;
CREATE POLICY member_departments_write ON public.member_departments FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.member_stories (
  id TEXT PRIMARY KEY,
  member_id TEXT,
  term_id TEXT,
  title TEXT,
  content TEXT,
  cover_image TEXT,
  submission_status TEXT,
  visibility TEXT,
  authorization_status TEXT,
  created_at TEXT
);
ALTER TABLE public.member_stories ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.member_stories TO authenticated, anon;
DROP POLICY IF EXISTS member_stories_read ON public.member_stories;
CREATE POLICY member_stories_read ON public.member_stories FOR SELECT TO authenticated, anon USING (true);
-- 公开纪念馆表：写入仅限已登录用户
DROP POLICY IF EXISTS member_stories_write ON public.member_stories;
CREATE POLICY member_stories_write ON public.member_stories FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.member_terms (
  id TEXT PRIMARY KEY,
  member_id TEXT,
  term_id TEXT,
  team_id TEXT,
  role TEXT,
  is_team_leader TEXT,
  participation_status TEXT,
  verification_status TEXT,
  note TEXT
);
ALTER TABLE public.member_terms ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.member_terms TO authenticated, anon;
DROP POLICY IF EXISTS member_terms_read ON public.member_terms;
CREATE POLICY member_terms_read ON public.member_terms FOR SELECT TO authenticated, anon USING (true);
-- 公开纪念馆表：写入仅限已登录用户
DROP POLICY IF EXISTS member_terms_write ON public.member_terms;
CREATE POLICY member_terms_write ON public.member_terms FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.members (
  id TEXT PRIMARY KEY,
  name TEXT,
  english TEXT,
  email TEXT,
  avatar TEXT,
  team TEXT,
  role TEXT,
  status TEXT,
  joined TEXT,
  bio TEXT,
  points TEXT,
  monthPoints TEXT,
  totalPoints TEXT,
  tasks TEXT,
  events TEXT,
  years TEXT,
  first_join_year TEXT,
  member_status TEXT,
  public_visibility TEXT,
  authorization_status TEXT,
  introduction TEXT,
  position TEXT,
  feishu_open_id TEXT,
  feishu_union_id TEXT,
  feishu_user_id TEXT,
  nickname TEXT,
  avatar_72 TEXT,
  avatar_240 TEXT,
  avatar_640 TEXT,
  avatar_origin TEXT,
  feishu_profile TEXT,
  feishu_departments TEXT,
  is_login_enabled TEXT,
  sync_state TEXT,
  last_sync_at TEXT
);
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.members TO authenticated;
DROP POLICY IF EXISTS members_read ON public.members;
CREATE POLICY members_read ON public.members FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS members_write ON public.members;
CREATE POLICY members_write ON public.members FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.monthly_member_records (
  id TEXT PRIMARY KEY,
  report_id TEXT,
  member TEXT,
  participation TEXT,
  contributions TEXT,
  personal_note TEXT,
  evaluation TEXT,
  extra TEXT,
  task_count TEXT,
  event_count TEXT,
  suggested_points TEXT,
  follow_up TEXT
);
ALTER TABLE public.monthly_member_records ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.monthly_member_records TO authenticated;
DROP POLICY IF EXISTS monthly_member_records_read ON public.monthly_member_records;
CREATE POLICY monthly_member_records_read ON public.monthly_member_records FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS monthly_member_records_write ON public.monthly_member_records;
CREATE POLICY monthly_member_records_write ON public.monthly_member_records FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.notification_logs (
  id TEXT PRIMARY KEY,
  event_type TEXT,
  target_type TEXT,
  target_id TEXT,
  status TEXT,
  retry_count TEXT,
  error TEXT,
  created_at TEXT,
  message_id TEXT,
  payload TEXT
);
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notification_logs TO authenticated;
DROP POLICY IF EXISTS notification_logs_read ON public.notification_logs;
CREATE POLICY notification_logs_read ON public.notification_logs FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS notification_logs_write ON public.notification_logs;
CREATE POLICY notification_logs_write ON public.notification_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.openmic_checkins (
  id TEXT PRIMARY KEY,
  event_id TEXT,
  participant_id TEXT,
  checked_at TEXT,
  channel TEXT,
  operator TEXT,
  note TEXT
);
ALTER TABLE public.openmic_checkins ENABLE ROW LEVEL SECURITY;
-- 服务端专用：anon/authenticated 无授权，仅 service_role 可读写
REVOKE ALL ON TABLE public.openmic_checkins FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.openmic_events (
  id TEXT PRIMARY KEY,
  title TEXT,
  year TEXT,
  event_date TEXT,
  start_time TEXT,
  venue TEXT,
  status TEXT,
  checkin_open TEXT,
  description TEXT,
  created_at TEXT,
  created_by TEXT
);
ALTER TABLE public.openmic_events ENABLE ROW LEVEL SECURITY;
-- 服务端专用：anon/authenticated 无授权，仅 service_role 可读写
REVOKE ALL ON TABLE public.openmic_events FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.openmic_judges (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT,
  feishu_open_id TEXT,
  member_id TEXT,
  title TEXT,
  active TEXT,
  created_at TEXT
);
ALTER TABLE public.openmic_judges ENABLE ROW LEVEL SECURITY;
-- 服务端专用：anon/authenticated 无授权，仅 service_role 可读写
REVOKE ALL ON TABLE public.openmic_judges FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.openmic_participants (
  id TEXT PRIMARY KEY,
  event_id TEXT,
  name TEXT,
  english TEXT,
  school TEXT,
  grade TEXT,
  batch TEXT,
  phone TEXT,
  topic TEXT,
  background TEXT,
  order_no TEXT,
  created_at TEXT
);
ALTER TABLE public.openmic_participants ENABLE ROW LEVEL SECURITY;
-- 服务端专用：anon/authenticated 无授权，仅 service_role 可读写
REVOKE ALL ON TABLE public.openmic_participants FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.openmic_rubrics (
  id TEXT PRIMARY KEY,
  version TEXT,
  title TEXT,
  rubric_json TEXT,
  updated_at TEXT,
  updated_by TEXT
);
ALTER TABLE public.openmic_rubrics ENABLE ROW LEVEL SECURITY;
-- 服务端专用：anon/authenticated 无授权，仅 service_role 可读写
REVOKE ALL ON TABLE public.openmic_rubrics FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.openmic_scores (
  id TEXT PRIMARY KEY,
  event_id TEXT,
  participant_id TEXT,
  judge_id TEXT,
  judge_name TEXT,
  scores_json TEXT,
  total TEXT,
  note TEXT,
  status TEXT,
  rubric_version TEXT,
  created_at TEXT,
  updated_at TEXT
);
ALTER TABLE public.openmic_scores ENABLE ROW LEVEL SECURITY;
-- 服务端专用：anon/authenticated 无授权，仅 service_role 可读写
REVOKE ALL ON TABLE public.openmic_scores FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.point_appeals (
  id TEXT PRIMARY KEY,
  member TEXT,
  tx_id TEXT,
  tx_source TEXT,
  points TEXT,
  reason TEXT,
  status TEXT,
  handler TEXT,
  reply TEXT,
  created TEXT,
  updated TEXT
);
ALTER TABLE public.point_appeals ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.point_appeals TO authenticated;
DROP POLICY IF EXISTS point_appeals_read ON public.point_appeals;
CREATE POLICY point_appeals_read ON public.point_appeals FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS point_appeals_write ON public.point_appeals;
CREATE POLICY point_appeals_write ON public.point_appeals FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.points_rules (
  id TEXT PRIMARY KEY,
  action TEXT,
  type TEXT,
  unit TEXT,
  scope TEXT,
  points TEXT,
  enabled TEXT,
  condition TEXT
);
ALTER TABLE public.points_rules ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.points_rules TO authenticated;
DROP POLICY IF EXISTS points_rules_read ON public.points_rules;
CREATE POLICY points_rules_read ON public.points_rules FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS points_rules_write ON public.points_rules;
CREATE POLICY points_rules_write ON public.points_rules FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.points_transactions (
  id TEXT PRIMARY KEY,
  txid TEXT,
  member TEXT,
  team TEXT,
  type TEXT,
  source TEXT,
  date TEXT,
  status TEXT,
  reason TEXT,
  rule_id TEXT,
  report_id TEXT,
  points TEXT,
  year TEXT,
  month TEXT
);
ALTER TABLE public.points_transactions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.points_transactions TO authenticated;
DROP POLICY IF EXISTS points_transactions_read ON public.points_transactions;
CREATE POLICY points_transactions_read ON public.points_transactions FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS points_transactions_write ON public.points_transactions;
CREATE POLICY points_transactions_write ON public.points_transactions FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.report_reviews (
  id TEXT PRIMARY KEY,
  report_id TEXT,
  reviewer TEXT,
  action TEXT,
  comment TEXT,
  created TEXT
);
ALTER TABLE public.report_reviews ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.report_reviews TO authenticated;
DROP POLICY IF EXISTS report_reviews_read ON public.report_reviews;
CREATE POLICY report_reviews_read ON public.report_reviews FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS report_reviews_write ON public.report_reviews;
CREATE POLICY report_reviews_write ON public.report_reviews FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.reports (
  id TEXT PRIMARY KEY,
  team TEXT,
  leader TEXT,
  month TEXT,
  submitted TEXT,
  status TEXT,
  summary TEXT,
  goal TEXT,
  next TEXT,
  details TEXT,
  active TEXT,
  praised_member TEXT,
  tasks TEXT,
  hours TEXT,
  points TEXT,
  year TEXT
);
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.reports TO authenticated;
DROP POLICY IF EXISTS reports_read ON public.reports;
CREATE POLICY reports_read ON public.reports FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS reports_write ON public.reports;
CREATE POLICY reports_write ON public.reports FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.reserve_volunteers (
  id TEXT PRIMARY KEY,
  name TEXT,
  english TEXT,
  email TEXT,
  phone TEXT,
  previous_team TEXT,
  years TEXT,
  availability TEXT,
  skills TEXT,
  note TEXT,
  created TEXT
);
ALTER TABLE public.reserve_volunteers ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.reserve_volunteers TO authenticated;
DROP POLICY IF EXISTS reserve_volunteers_read ON public.reserve_volunteers;
CREATE POLICY reserve_volunteers_read ON public.reserve_volunteers FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS reserve_volunteers_write ON public.reserve_volunteers;
CREATE POLICY reserve_volunteers_write ON public.reserve_volunteers FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.task_members (
  id TEXT PRIMARY KEY,
  task_id TEXT,
  member TEXT
);
ALTER TABLE public.task_members ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.task_members TO authenticated;
DROP POLICY IF EXISTS task_members_read ON public.task_members;
CREATE POLICY task_members_read ON public.task_members FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS task_members_write ON public.task_members;
CREATE POLICY task_members_write ON public.task_members FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.tasks (
  id TEXT PRIMARY KEY,
  title TEXT,
  project TEXT,
  team TEXT,
  owner TEXT,
  collaborators TEXT,
  due TEXT,
  priority TEXT,
  type TEXT,
  status TEXT,
  importance TEXT,
  start TEXT,
  month TEXT,
  deliverable TEXT,
  link TEXT,
  note TEXT,
  progress TEXT,
  hours TEXT,
  year TEXT,
  points TEXT
);
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tasks TO authenticated;
DROP POLICY IF EXISTS tasks_read ON public.tasks;
CREATE POLICY tasks_read ON public.tasks FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS tasks_write ON public.tasks;
CREATE POLICY tasks_write ON public.tasks FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.team_members (
  id TEXT PRIMARY KEY,
  member_id TEXT,
  team_id TEXT,
  is_primary TEXT,
  role TEXT
);
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.team_members TO authenticated;
DROP POLICY IF EXISTS team_members_read ON public.team_members;
CREATE POLICY team_members_read ON public.team_members FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS team_members_write ON public.team_members;
CREATE POLICY team_members_write ON public.team_members FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.teams (
  id TEXT PRIMARY KEY,
  name TEXT,
  short TEXT,
  color TEXT,
  leader TEXT,
  description TEXT,
  avatars TEXT,
  status TEXT,
  members TEXT,
  tasks TEXT,
  done TEXT,
  active TEXT,
  points TEXT,
  workload TEXT,
  feishu_open_department_id TEXT,
  feishu_department_name TEXT
);
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.teams TO authenticated;
DROP POLICY IF EXISTS teams_read ON public.teams;
CREATE POLICY teams_read ON public.teams FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS teams_write ON public.teams;
CREATE POLICY teams_write ON public.teams FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.term_teams (
  id TEXT PRIMARY KEY,
  term_id TEXT,
  name TEXT,
  description TEXT,
  sort_order TEXT
);
ALTER TABLE public.term_teams ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.term_teams TO authenticated, anon;
DROP POLICY IF EXISTS term_teams_read ON public.term_teams;
CREATE POLICY term_teams_read ON public.term_teams FOR SELECT TO authenticated, anon USING (true);
-- 公开纪念馆表：写入仅限已登录用户
DROP POLICY IF EXISTS term_teams_write ON public.term_teams;
CREATE POLICY term_teams_write ON public.term_teams FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.terms (
  id TEXT PRIMARY KEY,
  term_number TEXT,
  year TEXT,
  theme_cn TEXT,
  theme_en TEXT,
  theme_keywords TEXT,
  theme_description TEXT,
  event_name TEXT,
  event_date TEXT,
  venue TEXT,
  series TEXT,
  leader TEXT,
  speaker_count TEXT,
  audience_count TEXT,
  member_count TEXT,
  cover_image TEXT,
  poster_image TEXT,
  historical_summary TEXT,
  verification_status TEXT,
  source_count TEXT,
  sort TEXT
);
ALTER TABLE public.terms ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.terms TO authenticated, anon;
DROP POLICY IF EXISTS terms_read ON public.terms;
CREATE POLICY terms_read ON public.terms FOR SELECT TO authenticated, anon USING (true);
-- 公开纪念馆表：写入仅限已登录用户
DROP POLICY IF EXISTS terms_write ON public.terms;
CREATE POLICY terms_write ON public.terms FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  email TEXT,
  name TEXT,
  role TEXT,
  avatar TEXT,
  status TEXT
);
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.users TO authenticated;
DROP POLICY IF EXISTS users_read ON public.users;
CREATE POLICY users_read ON public.users FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS users_write ON public.users;
CREATE POLICY users_write ON public.users FOR ALL TO authenticated USING (true) WITH CHECK (true);
