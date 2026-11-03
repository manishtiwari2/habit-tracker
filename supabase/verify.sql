-- =============================================================================
-- Project 30 — schema audit (read-only)
--
-- Run this in the Supabase Dashboard → SQL Editor against the live project and
-- compare the output before trusting the app against it. Nothing here writes.
--
-- What "all good" looks like:
--   · query 1 — every row present = yes, rls_enabled = yes
--   · query 2 — public_profiles_view = true, view_leaks_email = false
--   · query 3 — feed_broadcastable = true
--   · query 4 — includes profiles_select, encouragements_select, check_ins_all
--   · query 5 — one row: handle_new_user
--   · query 7 — uuid / uuid / uuid, app_users_still_present = false
--   · query 8 — see the expected values printed above it
--
-- If anything is missing, re-run the files in supabase/migrations, in order. They
-- are written to be safely re-runnable (create-if-not-exists, drop-policy-then-
-- create, create-or-replace) and contain no drop-table / delete / truncate on
-- your data, so existing rows are never touched.
--
-- ONE EXCEPTION, checked by query 7 below: the two-person schema stored user ids
-- as `text` and referenced `app_users`. The cohort schema uses `uuid` everywhere.
-- `create table if not exists` will not change a column's type, so on a database
-- that already ran the old schema, re-running schema.sql *looks* like it worked
-- and then every insert fails on a type mismatch. That case needs the legacy
-- tables dropped first — see the note on query 7.
-- =============================================================================

-- 1. Tables the app reads and writes.
select t.table_name,
       to_regclass('public.' || t.table_name) is not null as present,
       coalesce(p.relrowsecurity, false)                  as rls_enabled
from (values
  ('profiles'), ('habits'), ('habit_completions'), ('mood_logs'),
  ('encouragements'), ('gallery_photos'), ('pair_goals'),
  ('check_ins'), ('commitments'), ('baselines')
) as t(table_name)
left join pg_class p on p.relname = t.table_name and p.relkind = 'r'
left join pg_namespace n on n.oid = p.relnamespace and n.nspname = 'public'
order by t.table_name;

-- 2. The roster view the leaderboard / community screens read (no email column).
select to_regclass('public.public_profiles') is not null as public_profiles_view,
       exists (
         select 1 from information_schema.columns
         where table_schema = 'public' and table_name = 'public_profiles'
           and column_name = 'email'
       ) as view_leaks_email;  -- must be false

-- 3. Group feed: a broadcast post is a row with to_user_id IS NULL.
select is_nullable = 'YES' as feed_broadcastable
from information_schema.columns
where table_schema = 'public' and table_name = 'encouragements'
  and column_name = 'to_user_id';

-- 4. Policies that must exist for a multi-user cohort.
select tablename, policyname, cmd
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 5. Auth wiring: new sign-ups must get a profile row automatically.
select tgname
from pg_trigger
where tgrelid = 'auth.users'::regclass and not tgisinternal;

-- 6. Who is actually in the cohort right now.
select (select count(*) from public.profiles)                                  as profiles,
       (select count(*) from public.profiles where role = 'admin')             as admins,
       (select count(*) from public.check_ins)                                 as check_ins,
       (select count(*) from public.encouragements where to_user_id is null)   as feed_posts;

-- 7. Old-schema detector — the only thing query 1 cannot tell you.
--    A cohort database reads uuid / uuid / uuid, app_users_still_present = false.
--    profiles_present = false means the project is empty: run schema.sql once and stop.
--    Any `text` here means the tables came from the two-person schema.
select
  (select data_type from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name = 'id')                                            as profiles_id,
  (select data_type from information_schema.columns
    where table_schema = 'public' and table_name = 'habits'
      and column_name = 'user_id')                                       as habits_user_id,
  (select data_type from information_schema.columns
    where table_schema = 'public' and table_name = 'encouragements'
      and column_name = 'from_user_id')                                  as encouragements_from,
  to_regclass('public.app_users') is not null                            as app_users_still_present,
  to_regclass('public.profiles')  is not null                            as profiles_present;

-- 8. Launch hardening (migration 20261103000000). All must read as shown:
--    leaderboard_view = true, settings_table = true, settings_rows = 1,
--    profile_guard = true, checkin_validation = true, old_view_gone = true,
--    anon_grants = 0 (logged-out callers can read nothing).
select
  to_regclass('public.leaderboard_checkins') is not null                    as leaderboard_view,
  to_regclass('public.challenge_settings')   is not null                    as settings_table,
  (select count(*) from public.challenge_settings)                          as settings_rows,
  exists (select 1 from pg_trigger where tgname = 'profiles_guard_update')  as profile_guard,
  exists (select 1 from pg_trigger where tgname = 'check_ins_validate')     as checkin_validation,
  to_regclass('public.monthly_progress') is null                            as old_view_gone,
  (select count(*) from information_schema.role_table_grants
    where grantee = 'anon' and table_schema = 'public')                     as anon_grants;

-- Resolving that case means dropping the legacy tables first, which deletes the
-- two-person demo history. Deliberately left commented out — read it before using.
--
--   drop table if exists
--     public.baselines, public.commitments, public.check_ins,
--     public.pair_goals, public.gallery_photos, public.encouragements,
--     public.mood_logs, public.habit_completions, public.habits,
--     public.profiles, public.app_users cascade;
--   drop view  if exists public.public_profiles;
--   drop view  if exists public.monthly_progress;
--   -- then run the whole of supabase/schema.sql
