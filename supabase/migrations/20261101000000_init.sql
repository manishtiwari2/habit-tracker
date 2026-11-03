-- =============================================================================
-- Project 30 — Supabase schema (multi-user)
--
-- A 30-day challenge for up to ~150 participants. Anyone can sign up; a
-- database trigger provisions their `profiles` row automatically, so there is
-- no manual seeding step. Row-level security scopes writes to each participant
-- and reserves moderation for admins.
--
-- Run this once in the Supabase SQL editor on a FRESH project. It is
-- idempotent (if-not-exists / create-or-replace), so re-running after later
-- phases append their tables is safe.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- Profiles — one per participant, keyed by the Supabase auth UUID.
-- Replaces the old two-person `app_users` slug table.
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  display_name text not null default 'Participant',
  level        text not null default 'starter'
                 check (level in ('starter','standard','athlete')),
  role         text not null default 'member'
                 check (role in ('member','admin')),
  buddy_id     uuid references public.profiles (id) on delete set null,
  banned       boolean not null default false,
  joined_at    timestamptz not null default now()
);

create index if not exists profiles_level_idx on public.profiles (level);

-- Public projection of profiles: everything the leaderboard / community needs,
-- minus the email address. Views run as their owner, so this intentionally
-- exposes all rows (limited columns) to authenticated users while the base
-- `profiles` table stays locked to own-row + admin.
create or replace view public.public_profiles as
select id, display_name, level, role, buddy_id, banned, joined_at
from public.profiles;

-- -----------------------------------------------------------------------------
-- Auth wiring
-- -----------------------------------------------------------------------------

-- Caller is a provisioned, non-banned participant.
create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not banned);
$$;

-- Caller is an admin.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Auto-provision a profile the moment an auth user is created. The first
-- account matching the admin email becomes an admin; everyone else is a member.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  admin_email text := 'admin@example.com';  -- replaced by 0002 (admins are promoted with SQL)
begin
  insert into public.profiles (id, email, display_name, level, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'level', 'starter'),
    case when lower(new.email) = admin_email then 'admin' else 'member' end
  )
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Defence in depth: a non-admin can never flip a role (own or anyone's).
create or replace function public.prevent_role_escalation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Only an admin can change a role';
  end if;
  return new;
end; $$;

drop trigger if exists profiles_prevent_role_escalation on public.profiles;
create trigger profiles_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- -----------------------------------------------------------------------------
-- Habits — each participant's personal habits (P30 wins are layered on later).
-- -----------------------------------------------------------------------------
create table if not exists public.habits (
  id          text primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  name        text not null,
  emoji       text not null default '✅',
  description text default '',
  category    text not null default 'other'
                check (category in ('coding','study','reading','exercise','meditation',
                                    'projects','health','sleep','discipline','other')),
  frequency   jsonb not null default '{"kind":"daily"}'::jsonb,
  target_days int  not null default 30 check (target_days between 1 and 31),
  active      boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists habits_user_idx on public.habits (user_id, sort_order);

-- -----------------------------------------------------------------------------
-- Completions — one row per (habit, day). Absence of a row means "not done".
-- -----------------------------------------------------------------------------
create table if not exists public.habit_completions (
  habit_id   text not null references public.habits (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  date       date not null,
  created_at timestamptz not null default now(),
  primary key (habit_id, date)
);

create index if not exists completions_user_date_idx on public.habit_completions (user_id, date);

-- -----------------------------------------------------------------------------
-- Mood log — private to its owner.
-- -----------------------------------------------------------------------------
create table if not exists public.mood_logs (
  user_id uuid not null references public.profiles (id) on delete cascade,
  date    date not null,
  mood    smallint not null check (mood between 1 and 5),
  note    text,
  primary key (user_id, date)
);

-- -----------------------------------------------------------------------------
-- Encouragements — the community cheer feed. A row with to_user_id = NULL is a
-- broadcast to the whole group feed; a set recipient is a direct message.
-- -----------------------------------------------------------------------------
create table if not exists public.encouragements (
  id           text primary key default gen_random_uuid()::text,
  from_user_id uuid not null references public.profiles (id) on delete cascade,
  to_user_id   uuid references public.profiles (id) on delete cascade,
  kind         text not null default 'cheer'
                 check (kind in ('cheer','fire','clap','heart','note')),
  message      text not null default '',
  habit_id     text references public.habits (id) on delete set null,
  created_at   timestamptz not null default now()
);

create index if not exists encouragements_to_idx on public.encouragements (to_user_id, created_at desc);
create index if not exists encouragements_from_idx on public.encouragements (from_user_id, created_at desc);

-- Idempotent: allow broadcast cheers (recipient NULL) on databases created before
-- the group feed existed. Harmless re-run on fresh installs.
alter table public.encouragements alter column to_user_id drop not null;

-- -----------------------------------------------------------------------------
-- Gallery photos — shared album.
-- -----------------------------------------------------------------------------
create table if not exists public.gallery_photos (
  id         text primary key default gen_random_uuid()::text,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  url        text not null,
  caption    text,
  created_at timestamptz not null default now()
);

create index if not exists gallery_photos_created_idx on public.gallery_photos (created_at desc);

-- -----------------------------------------------------------------------------
-- Goals — personal bucket list / milestones (shared goals are a later phase).
-- -----------------------------------------------------------------------------
create table if not exists public.pair_goals (
  id             text primary key default gen_random_uuid()::text,
  user_id        uuid references public.profiles (id) on delete cascade,
  title          text not null,
  description    text,
  category       text not null default 'lifestyle',
  target_date    text,
  completed      boolean not null default false,
  completed_by   uuid references public.profiles (id) on delete set null,
  completed_at   timestamptz,
  target_amount  numeric,
  current_amount numeric,
  unit           text,
  created_at     timestamptz not null default now()
);

create index if not exists pair_goals_user_idx on public.pair_goals (user_id);

-- -----------------------------------------------------------------------------
-- Project 30 — nightly check-ins (one row per participant per challenge day).
-- -----------------------------------------------------------------------------
create table if not exists public.check_ins (
  user_id          uuid not null references public.profiles (id) on delete cascade,
  date             date not null,
  day              smallint not null check (day between 1 and 30),
  level            text not null default 'starter'
                     check (level in ('starter','standard','athlete')),
  bad_day          boolean not null default false,
  wins             jsonb not null default '{}'::jsonb,
  non_negotiables  jsonb not null default '{}'::jsonb,
  win_of_day       text,
  hardest_moment   text,
  mood             smallint check (mood between 1 and 10),
  journal          jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  primary key (user_id, date)
);

create index if not exists check_ins_day_idx on public.check_ins (day);

-- -----------------------------------------------------------------------------
-- Project 30 — "My Commitment", filled in before Day 1 (one row per person).
-- -----------------------------------------------------------------------------
create table if not exists public.commitments (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  level      text not null default 'starter'
               check (level in ('starter','standard','athlete')),
  skill      text not null default '',
  rules      text not null default '',
  why        text not null default '',
  day30      text not null default '',
  carry3     text,
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Project 30 — Day 0 / Day 30 baselines. Private to the owner.
-- -----------------------------------------------------------------------------
create table if not exists public.baselines (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  phase      text not null check (phase in ('day0','day30')),
  values     jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, phase)
);

-- -----------------------------------------------------------------------------
-- Monthly progress view (kept for analytics; uuid-keyed now).
-- -----------------------------------------------------------------------------
create or replace view public.monthly_progress as
select
  h.user_id,
  date_trunc('month', c.date)::date as month,
  count(*)                          as done,
  sum(h.target_days)                as target_estimate
from public.habit_completions c
join public.habits h on h.id = c.habit_id
group by h.user_id, date_trunc('month', c.date);

-- =============================================================================
-- Grants
-- =============================================================================
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant select on public.public_profiles to authenticated;
grant select on public.monthly_progress to authenticated;

-- =============================================================================
-- Row-level security
-- =============================================================================
alter table public.profiles          enable row level security;
alter table public.habits            enable row level security;
alter table public.habit_completions enable row level security;
alter table public.mood_logs         enable row level security;
alter table public.encouragements    enable row level security;
alter table public.gallery_photos    enable row level security;
alter table public.pair_goals        enable row level security;
alter table public.check_ins         enable row level security;
alter table public.commitments       enable row level security;
alter table public.baselines         enable row level security;

-- Profiles: see your own full row; admins see everyone. Self-create allowed as
-- a fallback (the trigger normally does it). Update own row, or any row if admin.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
  for insert with check (id = auth.uid());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Habits: private to owner (admins can moderate).
drop policy if exists habits_all on public.habits;
create policy habits_all on public.habits
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- Completions: private to owner (admins can moderate).
drop policy if exists completions_all on public.habit_completions;
create policy completions_all on public.habit_completions
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- Mood: strictly private to owner.
drop policy if exists mood_all on public.mood_logs;
create policy mood_all on public.mood_logs
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Encouragements: read the whole group feed (to_user_id IS NULL) plus your own
-- direct messages (admins read all); send only as you.
drop policy if exists encouragements_select on public.encouragements;
create policy encouragements_select on public.encouragements
  for select using (
    public.is_admin() or to_user_id is null or to_user_id = auth.uid() or from_user_id = auth.uid()
  );

drop policy if exists encouragements_insert on public.encouragements;
create policy encouragements_insert on public.encouragements
  for insert with check (from_user_id = auth.uid());

drop policy if exists encouragements_delete on public.encouragements;
create policy encouragements_delete on public.encouragements
  for delete using (public.is_admin());

-- Gallery: shared album — every member reads; you write/delete your own.
drop policy if exists gallery_select on public.gallery_photos;
create policy gallery_select on public.gallery_photos
  for select using (public.is_member());

drop policy if exists gallery_insert on public.gallery_photos;
create policy gallery_insert on public.gallery_photos
  for insert with check (user_id = auth.uid());

drop policy if exists gallery_delete on public.gallery_photos;
create policy gallery_delete on public.gallery_photos
  for delete using (user_id = auth.uid() or public.is_admin());

-- Goals: private to owner (admins can moderate).
drop policy if exists goals_all on public.pair_goals;
create policy goals_all on public.pair_goals
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- Check-ins: private reflections — owner writes/reads, admins moderate. The
-- leaderboard (a later phase) reads a non-sensitive aggregate view, not this.
drop policy if exists check_ins_all on public.check_ins;
create policy check_ins_all on public.check_ins
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- Commitments: private to owner (admins can moderate).
drop policy if exists commitments_all on public.commitments;
create policy commitments_all on public.commitments
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- Baselines: body measurements — strictly private to the owner.
drop policy if exists baselines_all on public.baselines;
create policy baselines_all on public.baselines
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- =============================================================================
-- Storage policies for the 'gallery' bucket
-- =============================================================================
drop policy if exists "gallery public view" on storage.objects;
create policy "gallery public view" on storage.objects
  for select using (bucket_id = 'gallery');

drop policy if exists "gallery member upload" on storage.objects;
create policy "gallery member upload" on storage.objects
  for insert with check (bucket_id = 'gallery' and auth.role() = 'authenticated');

drop policy if exists "gallery owner delete" on storage.objects;
create policy "gallery owner delete" on storage.objects
  for delete using (
    bucket_id = 'gallery'
    and (auth.role() = 'authenticated')
    and ((storage.foldername(name))[1] = auth.uid()::text)
  );

-- =============================================================================
-- Realtime (idempotent)
-- =============================================================================
do $$
declare t text;
begin
  foreach t in array array['profiles','habits','habit_completions','encouragements','gallery_photos','pair_goals','check_ins','commitments','baselines']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- =============================================================================
-- Done. Signup is open — no manual user seeding. The first account created with
-- the admin email above becomes an admin; promote others from the admin panel.
-- =============================================================================
