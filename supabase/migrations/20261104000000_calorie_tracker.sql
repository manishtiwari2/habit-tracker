-- =============================================================================
-- Project 30 — calorie tracker
--
-- Run after 20261103000000_launch_hardening.sql, in the Supabase SQL editor.
-- Safe to re-run. Both tables are strictly private to their owner: not even
-- admins can read them (body measurements and food logs are personal).
-- =============================================================================

-- A person's food log: one row per thing eaten.
create table if not exists public.food_logs (
  id         text primary key default gen_random_uuid()::text,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  date       date not null,
  meal       text not null check (meal in ('breakfast','lunch','snack','dinner')),
  name       text not null check (char_length(name) between 1 and 80),
  calories   int  not null check (calories between 0 and 5000),
  created_at timestamptz not null default now()
);

create index if not exists food_logs_user_date_idx on public.food_logs (user_id, date);

-- Height, weight and goal, used to work out the daily calorie target.
create table if not exists public.calorie_settings (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  sex        text not null check (sex in ('male','female')),
  age        int  not null check (age between 10 and 100),
  height_cm  numeric not null check (height_cm between 100 and 250),
  weight_kg  numeric not null check (weight_kg between 25 and 250),
  activity   text not null check (activity in ('sedentary','light','moderate','active','very_active')),
  goal       text not null check (goal in ('lose','maintain','gain')),
  updated_at timestamptz not null default now()
);

alter table public.food_logs        enable row level security;
alter table public.calorie_settings enable row level security;

-- Owner only. Banned users can read but not write.
drop policy if exists food_logs_select on public.food_logs;
create policy food_logs_select on public.food_logs
  for select using (user_id = (select auth.uid()));

drop policy if exists food_logs_write on public.food_logs;
create policy food_logs_write on public.food_logs
  for all using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));

drop policy if exists calorie_settings_select on public.calorie_settings;
create policy calorie_settings_select on public.calorie_settings
  for select using (user_id = (select auth.uid()));

drop policy if exists calorie_settings_write on public.calorie_settings;
create policy calorie_settings_write on public.calorie_settings
  for all using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));

-- Logged-out callers get nothing; logged-in callers are limited by the policies above.
revoke all on public.food_logs, public.calorie_settings from anon;
grant select, insert, update, delete on public.food_logs, public.calorie_settings to authenticated;
