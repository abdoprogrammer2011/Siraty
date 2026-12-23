-- Siraty repeatable RLS and abuse verification template.
-- Run against staging only. Replace UUID placeholders with two real auth.users UUIDs
-- and execute as a database role that can SET ROLE anon/authenticated.
--
-- Supabase auth.uid()/auth.role() derive from request JWT claims. In SQL Editor,
-- prefer running the negative checks through the Supabase JS test harness so
-- actual anon/authenticated API keys and sessions are used.

\set other_user '00000000-0000-0000-0000-000000000002'
\set owner_user '00000000-0000-0000-0000-000000000001'

-- 1. Cross-user siraty_pages SELECT/UPDATE/DELETE checks (authenticated).
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner_user', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select count(*) as owner_visible_pages
from public.siraty_pages
where user_id = :'owner_user'::uuid;

select set_config('request.jwt.claim.sub', :'other_user', true);
select count(*) as foreign_pages_via_owner_policy
from public.siraty_pages
where user_id = :'owner_user'::uuid;

-- 2. Leads: other authenticated users must not select or update owner leads.
-- Replace the page/lead UUIDs before running.
select set_config('request.jwt.claim.sub', :'other_user', true);
select count(*) as cross_user_leads
from public.leads
where page_id = '00000000-0000-0000-0000-000000000010';

-- 3. Upgrade requests: another authenticated user must not read or write
-- another user's request.
select count(*) as cross_user_upgrade_requests
from public.upgrade_requests
where user_id = :'owner_user'::uuid;

-- 4. Anon API must not read owner/private tables. Run API-key negative tests
-- in a test harness rather than SQL Editor, because SQL Editor bypasses RLS.
reset role;

-- Expected negative-test assertions:
-- anon authenticated keys:
--   GET leads                         -> 401/403/empty under RLS
--   GET upgrade_requests cross-user   -> 401/403/empty
--   GET/UPDATE foreign siraty_pages   -> 401/403/empty
-- owner:
--   GET own leads                     -> succeeds
--   UPDATE only lead status           -> succeeds
--   UPDATE lead name/message          -> fails trigger
-- admin:
--   manages abuse_reports and upgrade requests through authorized policies/RPC

-- 5. page_events throttling:
-- Call public.record_page_event repeatedly (more than 10 in 10 seconds) and
-- assert the event count remains bounded. Verify invalid event types and
-- unpublished/banned pages do not create events.

-- 6. Orphan storage cleanup:
-- receipts: find objects not referenced by upgrade_requests.receipt_path.
-- avatars/assets: find objects not referenced by siraty_pages avatar_url/cover_url.
-- Delete only verified orphans after retention review; never recursively delete
-- the bucket or user directories based solely on prefix.
