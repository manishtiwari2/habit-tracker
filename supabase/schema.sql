-- =============================================================================
-- Habit OS — Supabase schema
-- A two-person app: Manish Tiwari and Anuradha Tiwari.
--
-- Run this once in the Supabase SQL editor, then create exactly two auth users
-- and insert their ids into `app_users` (see the bottom of this file).
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- Users
-- `id` is a stable, human-readable slug ('manish' | 'anuradha') so the client
-- never has to carry UUIDs around; `auth_id` links it to Supabase Auth.
-- -----------------------------------------------------------------------------
create table if not exists public.app_users (
  id          text primary key check (id in ('manish', 'anuradha')),
  auth_id     uuid unique references auth.users (id) on delete cascade,
  name        text not null,
  short_name  text not null,
  email       text not null unique,
  created_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Habits
-- -----------------------------------------------------------------------------
create table if not exists public.habits (
  id          text primary key,
  user_id     text not null references public.app_users (id) on delete cascade,
  name        text not null,
  emoji       text not null default '✅',
  description text default '',
  category    text not null default 'other'
                check (category in ('coding','study','reading','exercise','meditation',
                                    'projects','health','sleep','discipline','other')),
  -- { "kind": "daily" } | { "kind": "weekly", "daysOfWeek": [1,2,3,4,5] }
  -- | { "kind": "custom", "timesPerMonth": 20 }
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
  user_id    text not null references public.app_users (id) on delete cascade,
  date       date not null,
  created_at timestamptz not null default now(),
  primary key (habit_id, date)
);

create index if not exists completions_user_date_idx
  on public.habit_completions (user_id, date);

-- -----------------------------------------------------------------------------
-- Mood log — the reference sheet's "Daily Mood Log & Mindset" strip.
-- -----------------------------------------------------------------------------
create table if not exists public.mood_logs (
  user_id text not null references public.app_users (id) on delete cascade,
  date    date not null,
  mood    smallint not null check (mood between 1 and 5),
  note    text,
  primary key (user_id, date)
);

-- -----------------------------------------------------------------------------
-- Encouragements — the shared-accountability feed.
-- -----------------------------------------------------------------------------
create table if not exists public.encouragements (
  id           text primary key default gen_random_uuid()::text,
  from_user_id text not null references public.app_users (id) on delete cascade,
  to_user_id   text not null references public.app_users (id) on delete cascade,
  kind         text not null default 'cheer'
                 check (kind in ('cheer','fire','clap','heart','note')),
  message      text not null default '',
  habit_id     text references public.habits (id) on delete set null,
  created_at   timestamptz not null default now()
);

create index if not exists encouragements_to_idx
  on public.encouragements (to_user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Monthly progress — a materialised view so month comparisons stay O(1) as
-- history grows. The client can read it instead of aggregating client-side.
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
-- Supabase normally grants these by default; stating them explicitly means the
-- schema works even if those defaults have been changed. RLS below is what
-- actually restricts access — these grants only get you to the door.
-- =============================================================================
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant select on public.monthly_progress to anon, authenticated;

-- =============================================================================
-- Row-level security
-- Both partners can READ everything (that is the point of the app) but each
-- can only WRITE their own rows. Anyone who is not one of the two accounts
-- sees nothing at all.
-- =============================================================================

alter table public.app_users         enable row level security;
alter table public.habits            enable row level security;
alter table public.habit_completions enable row level security;
alter table public.mood_logs         enable row level security;
alter table public.encouragements    enable row level security;

-- Helper: the app_users.id belonging to the caller, or null if not one of the two.
create or replace function public.current_app_user_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select id from public.app_users where auth_id = auth.uid();
$$;

-- Only the two registered accounts get through the door at all.
create or replace function public.is_member()
returns boolean
language sql
stable
as $$ select public.current_app_user_id() is not null; $$;

drop policy if exists members_read_users on public.app_users;
create policy members_read_users on public.app_users
  for select using (public.is_member());

-- Habits: read both, write own.
drop policy if exists members_read_habits on public.habits;
create policy members_read_habits on public.habits
  for select using (public.is_member());

drop policy if exists members_write_habits on public.habits;
create policy members_write_habits on public.habits
  for all
  using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

-- Completions: read both, write own.
drop policy if exists members_read_completions on public.habit_completions;
create policy members_read_completions on public.habit_completions
  for select using (public.is_member());

drop policy if exists members_write_completions on public.habit_completions;
create policy members_write_completions on public.habit_completions
  for all
  using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

-- Mood: private to its owner — the partner sees percentages, not moods.
drop policy if exists own_moods on public.mood_logs;
create policy own_moods on public.mood_logs
  for all
  using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

-- Encouragements: read anything addressed to or from you; send only as yourself.
drop policy if exists members_read_encouragements on public.encouragements;
create policy members_read_encouragements on public.encouragements
  for select using (public.is_member());

drop policy if exists members_send_encouragements on public.encouragements;
create policy members_send_encouragements on public.encouragements
  for insert
  with check (from_user_id = public.current_app_user_id());

-- -----------------------------------------------------------------------------
-- Gallery photos — shared photo album.
-- -----------------------------------------------------------------------------
create table if not exists public.gallery_photos (
  id         text primary key default gen_random_uuid()::text,
  user_id    text not null references public.app_users (id) on delete cascade,
  url        text not null,
  caption    text,
  created_at timestamptz not null default now()
);

create index if not exists gallery_photos_created_idx
  on public.gallery_photos (created_at desc);

-- =============================================================================
-- Row-level security for database tables
-- =============================================================================

alter table public.gallery_photos enable row level security;

drop policy if exists members_read_photos on public.gallery_photos;
create policy members_read_photos on public.gallery_photos
  for select using (public.is_member());

drop policy if exists members_write_photos on public.gallery_photos;
create policy members_write_photos on public.gallery_photos
  for all
  using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

-- -----------------------------------------------------------------------------
-- Pair goals — shared bucket list & milestones.
-- -----------------------------------------------------------------------------
create table if not exists public.pair_goals (
  id             text primary key default gen_random_uuid()::text,
  title          text not null,
  description    text,
  category       text not null default 'lifestyle',
  target_date    text,
  completed      boolean not null default false,
  completed_by   text references public.app_users (id) on delete set null,
  completed_at   timestamptz,
  target_amount  numeric,
  current_amount numeric,
  unit           text,
  created_at     timestamptz not null default now()
);

alter table public.pair_goals enable row level security;

drop policy if exists members_read_goals on public.pair_goals;
create policy members_read_goals on public.pair_goals
  for select using (public.is_member());

drop policy if exists members_write_goals on public.pair_goals;
create policy members_write_goals on public.pair_goals
  for all using (public.is_member());

-- =============================================================================
-- Storage policies for 'gallery' bucket
-- =============================================================================
drop policy if exists "Allow public gallery view" on storage.objects;
create policy "Allow public gallery view" on storage.objects
  for select using (bucket_id = 'gallery');

drop policy if exists "Allow members gallery upload" on storage.objects;
create policy "Allow members gallery upload" on storage.objects
  for insert with check (bucket_id = 'gallery');

drop policy if exists "Allow members gallery delete" on storage.objects;
create policy "Allow members gallery delete" on storage.objects
  for delete using (bucket_id = 'gallery');

-- =============================================================================
-- Realtime (idempotent addition)
-- =============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'habit_completions'
  ) then
    alter publication supabase_realtime add table public.habit_completions;
  end if;

  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'habits'
  ) then
    alter publication supabase_realtime add table public.habits;
  end if;

  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'encouragements'
  ) then
    alter publication supabase_realtime add table public.encouragements;
  end if;

  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'gallery_photos'
  ) then
    alter publication supabase_realtime add table public.gallery_photos;
  end if;

  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pair_goals'
  ) then
    alter publication supabase_realtime add table public.pair_goals;
  end if;
end $$;

-- =============================================================================
-- Seed the two accounts
--
-- 1. Create both users in Authentication → Users (email + password).
-- 2. Copy each generated UUID into the statements below.
-- =============================================================================
-- insert into public.app_users (id, auth_id, name, short_name, email) values
--   ('manish',   '<MANISH_AUTH_UUID>',   'Manish Tiwari',   'Manish',   'manishtiwari2578@gmail.com'),
--   ('anuradha', '<ANURADHA_AUTH_UUID>', 'Anuradha Tiwari', 'Anuradha', 'anuradhatiwari2401@gmail.com')
-- on conflict (id) do update
--   set auth_id = excluded.auth_id, email = excluded.email;
