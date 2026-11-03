-- =============================================================================
-- Project 30 — nightly cohort reminder at 10:15 PM IST (16:45 UTC)
--
-- Runs in the Supabase Dashboard → SQL Editor of the SAME project that hosts
-- the app, after `supabase/functions/daily-reminder` has been deployed.
-- =============================================================================

-- 1. Extensions pg_cron (scheduler) and pg_net (outbound HTTP)
create extension if not exists "pg_cron";
create extension if not exists "pg_net";

-- 2. Drop any previous version of this job so re-running is safe.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'project30-daily-reminder') then
    perform cron.unschedule('project30-daily-reminder');
  end if;
  if exists (select 1 from cron.job where jobname = 'daily-habit-reminder-1015pm') then
    perform cron.unschedule('daily-habit-reminder-1015pm');
  end if;
end; $$;

-- 3. Store the two secrets in Supabase Vault ONCE, as separate queries. Run
--    these by hand in the SQL editor with your real values, and do NOT save the
--    filled-in versions in this file or in git:
--
--      select vault.create_secret('https://<PROJECT_REF>.supabase.co', 'project_url');
--      select vault.create_secret('<SERVICE_ROLE_KEY>', 'service_role_key');
--
--    <PROJECT_REF> is in your project URL (must match VITE_SUPABASE_URL).
--    <SERVICE_ROLE_KEY> is under Project Settings → API keys → service_role.
--    The service-role key bypasses every RLS policy, which is why it lives in
--    Vault and never in this file.

-- 4. Schedule the Edge Function call every day at 10:15 PM IST (16:45 UTC).
select cron.schedule(
  'project30-daily-reminder',
  '45 16 * * *', -- 16:45 UTC = 22:15 IST
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
             || '/functions/v1/daily-reminder',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' ||
          (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
      ),
      body := '{}'::jsonb
    );
  $$
);

-- =============================================================================
-- Verification
-- =============================================================================
-- Active jobs:
--   select jobid, jobname, schedule from cron.job;
-- Recent runs (status 'success' and a 200-ish return body):
--   select status, start_time, return_message
--   from cron.job_run_details order by start_time desc limit 10;
-- Manual smoke test from your own shell:
--   curl -X POST https://<PROJECT_REF>.supabase.co/functions/v1/daily-reminder \
--        -H "Authorization: Bearer <SERVICE_ROLE_KEY>" -H "Content-Type: application/json" -d '{}'
