-- =============================================================================
-- Project 30 — 0002: launch hardening
--
-- Run after 20261101000000_init.sql, in the Supabase SQL editor. Safe to re-run.
--
-- What this fixes:
--   1. Members can no longer edit their own banned / joined_at / email / role,
--      and can only move their level up.
--   2. Check-ins are validated on the server (real challenge day, no future
--      days, no old backfill).
--   3. The leaderboard can read everyone's score fields (and nothing private)
--      through a limited view.
--   4. Banned users are locked out of every write.
--   5. Logged-out (anon) callers can read nothing.
--   6. Admins are promoted with SQL, not by a hardcoded email.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Challenge settings — one row. The server uses it to check check-in dates.
-- Change start_date here (SQL editor) if the cohort start moves.
-- -----------------------------------------------------------------------------
create table if not exists public.challenge_settings (
  id          boolean primary key default true check (id),
  start_date  date    not null default date '2026-11-01',
  length_days int     not null default 30 check (length_days between 1 and 60),
  timezone    text    not null default 'Asia/Kolkata'
);

insert into public.challenge_settings (id) values (true) on conflict (id) do nothing;

alter table public.challenge_settings enable row level security;

drop policy if exists challenge_settings_read on public.challenge_settings;
create policy challenge_settings_read on public.challenge_settings
  for select to authenticated using (true);

-- -----------------------------------------------------------------------------
-- New users: everyone starts as a member. No hardcoded admin email.
-- To make someone an admin, run once in the SQL editor:
--   update public.profiles set role = 'admin' where email = 'you@example.com';
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta_level text := new.raw_user_meta_data->>'level';
  meta_name  text := nullif(btrim(coalesce(new.raw_user_meta_data->>'display_name', '')), '');
begin
  insert into public.profiles (id, email, display_name, level, role)
  values (
    new.id,
    new.email,
    left(coalesce(meta_name, split_part(new.email, '@', 1)), 60),
    case when meta_level in ('starter','standard','athlete') then meta_level else 'starter' end,
    'member'
  )
  on conflict (id) do nothing;
  return new;
end; $$;

-- -----------------------------------------------------------------------------
-- Profile guard. Replaces prevent_role_escalation.
-- A member editing their own row may change display_name, buddy_id, and move
-- level UP. Everything else needs an admin. The SQL editor (auth.uid() null)
-- is allowed, so you can promote admins and ban users from there.
-- -----------------------------------------------------------------------------
drop trigger if exists profiles_prevent_role_escalation on public.profiles;
drop function if exists public.prevent_role_escalation();

create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  old_rank int := case old.level when 'starter' then 1 when 'standard' then 2 else 3 end;
  new_rank int := case new.level when 'starter' then 1 when 'standard' then 2 else 3 end;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.id        is distinct from old.id
  or new.email     is distinct from old.email
  or new.role      is distinct from old.role
  or new.banned    is distinct from old.banned
  or new.joined_at is distinct from old.joined_at then
    raise exception 'That profile field can only be changed by an admin';
  end if;

  if new_rank < old_rank then
    raise exception 'Level can only go up';
  end if;

  return new;
end; $$;

drop trigger if exists profiles_guard_update on public.profiles;
create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- A person cannot be their own buddy.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_no_self_buddy') then
    alter table public.profiles
      add constraint profiles_no_self_buddy check (buddy_id is distinct from id);
  end if;
end $$;

-- Self-insert fallback can only ever create a plain member.
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
  for insert with check (id = auth.uid() and role = 'member' and not banned);

-- -----------------------------------------------------------------------------
-- Check-in validation. Admins and the SQL editor are exempt.
--   * date must be inside the challenge window and `day` must match it
--   * no future days (one day of slack for people ahead of IST)
--   * no check-ins older than two days (closes back-filling)
-- -----------------------------------------------------------------------------
create or replace function public.validate_check_in()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  s        public.challenge_settings;
  today    date;
  expected int;
begin
  if auth.uid() is null or public.is_admin() then
    new.updated_at := now();
    return new;
  end if;

  select * into s from public.challenge_settings where id;
  today    := (now() at time zone s.timezone)::date;
  expected := new.date - s.start_date + 1;

  if expected < 1 or expected > s.length_days then
    raise exception 'That date is outside the challenge';
  end if;
  if new.day <> expected then
    raise exception 'Day number does not match the date';
  end if;
  if new.date > today + 1 then
    raise exception 'You cannot check in for a future day';
  end if;
  if new.date < today - 2 then
    raise exception 'That day is closed for check-ins';
  end if;

  new.updated_at := now();
  return new;
end; $$;

drop trigger if exists check_ins_validate on public.check_ins;
create trigger check_ins_validate
  before insert or update on public.check_ins
  for each row execute function public.validate_check_in();

-- Keep free-text fields from becoming a storage dump.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'check_ins_size') then
    alter table public.check_ins add constraint check_ins_size check (
      coalesce(char_length(win_of_day), 0)      <= 500 and
      coalesce(char_length(hardest_moment), 0)  <= 500 and
      coalesce(octet_length(journal::text), 0)  <= 8000 and
      octet_length(wins::text)                  <= 1000 and
      octet_length(non_negotiables::text)       <= 1000
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'encouragements_message_len') then
    alter table public.encouragements add constraint encouragements_message_len
      check (char_length(message) <= 500);
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- Views
-- -----------------------------------------------------------------------------

-- Names and levels for the community. Banned users are hidden; callers must be
-- active members. (Runs as owner on purpose: the base table is own-row only.)
drop view if exists public.public_profiles;
create view public.public_profiles as
select id, display_name, level, role, buddy_id, joined_at
from public.profiles
where not banned and (select public.is_member());

-- The only part of check_ins other members may see: score fields, no journal,
-- no notes, no mood. Powers the leaderboard.
drop view if exists public.leaderboard_checkins;
create view public.leaderboard_checkins as
select c.user_id, c.date, c.day, c.level, c.bad_day, c.wins, c.non_negotiables
from public.check_ins c
join public.profiles p on p.id = c.user_id and not p.banned
where (select public.is_member());

-- Unused analytics view that bypassed RLS.
drop view if exists public.monthly_progress;

-- -----------------------------------------------------------------------------
-- Grants: logged-out callers get nothing. Logged-in callers are limited by RLS.
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on public.public_profiles, public.leaderboard_checkins from authenticated;
grant select on public.public_profiles, public.leaderboard_checkins to authenticated;

-- -----------------------------------------------------------------------------
-- Banned users can read (so the app can show a message) but not write.
-- -----------------------------------------------------------------------------
drop policy if exists habits_all on public.habits;
create policy habits_all on public.habits
  for all using ((user_id = auth.uid() and (select public.is_member())) or (select public.is_admin()))
  with check ((user_id = auth.uid() and (select public.is_member())) or (select public.is_admin()));

drop policy if exists completions_all on public.habit_completions;
create policy completions_all on public.habit_completions
  for all using ((user_id = auth.uid() and (select public.is_member())) or (select public.is_admin()))
  with check ((user_id = auth.uid() and (select public.is_member())) or (select public.is_admin()));

drop policy if exists mood_all on public.mood_logs;
create policy mood_all on public.mood_logs
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and (select public.is_member()));

drop policy if exists goals_all on public.pair_goals;
create policy goals_all on public.pair_goals
  for all using ((user_id = auth.uid() and (select public.is_member())) or (select public.is_admin()))
  with check ((user_id = auth.uid() and (select public.is_member())) or (select public.is_admin()));

drop policy if exists check_ins_all on public.check_ins;
create policy check_ins_all on public.check_ins
  for all using (user_id = auth.uid() or (select public.is_admin()))
  with check ((user_id = auth.uid() and (select public.is_member())) or (select public.is_admin()));

drop policy if exists commitments_all on public.commitments;
create policy commitments_all on public.commitments
  for all using ((user_id = auth.uid() and (select public.is_member())) or (select public.is_admin()))
  with check ((user_id = auth.uid() and (select public.is_member())) or (select public.is_admin()));

drop policy if exists baselines_all on public.baselines;
create policy baselines_all on public.baselines
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and (select public.is_member()));

drop policy if exists encouragements_insert on public.encouragements;
create policy encouragements_insert on public.encouragements
  for insert with check (from_user_id = auth.uid() and (select public.is_member()));

-- Gallery uploads must go into the uploader's own folder.
drop policy if exists "gallery member upload" on storage.objects;
create policy "gallery member upload" on storage.objects
  for insert with check (
    bucket_id = 'gallery'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- =============================================================================
-- Done. Next: promote yourself to admin (see the note above handle_new_user).
-- =============================================================================
