-- =============================================================================
-- Project 30 — profile pictures, intros and custom routines
--
-- Run after 20261105000000_google_signin_names.sql, in the Supabase SQL editor.
-- Safe to re-run.
--
-- This only ADDS things. Every new column is optional and starts empty, so no
-- existing profile, check-in, habit or food entry is changed or removed.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- New optional profile fields.
--   avatar_url  the picture (a public link into the `avatars` bucket)
--   bio         "About me", shown to every member on the profile page
--   goal        one line: what they want out of the 30 days
--   routine     custom mix of the 5 daily wins, e.g. {"body":"athlete","mind":"starter"}
-- -----------------------------------------------------------------------------
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists bio        text;
alter table public.profiles add column if not exists goal       text;
alter table public.profiles add column if not exists routine    jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_intro_size') then
    alter table public.profiles add constraint profiles_intro_size check (
      coalesce(char_length(bio), 0)        <= 300 and
      coalesce(char_length(goal), 0)       <= 120 and
      coalesce(char_length(avatar_url), 0) <= 500 and
      (routine is null or (jsonb_typeof(routine) = 'object' and octet_length(routine::text) <= 300))
    );
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- The roster view now carries the new fields so members can read each other's
-- introductions. Still no email, still hides banned users, still members only.
-- -----------------------------------------------------------------------------
drop view if exists public.public_profiles;
create view public.public_profiles as
select id, display_name, level, role, buddy_id, joined_at, avatar_url, bio, goal, routine
from public.profiles
where not banned and (select public.is_member());

revoke all on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to authenticated;

-- -----------------------------------------------------------------------------
-- Avatars bucket: small pictures anyone can see, but each person can only
-- write inside their own folder (the first part of the file path is their id).
-- 512 KB and picture formats only; the app also shrinks photos before upload.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars public read" on storage.objects;
create policy "avatars public read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars owner insert" on storage.objects;
create policy "avatars owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars owner update" on storage.objects;
create policy "avatars owner update" on storage.objects
  for update to authenticated
  using      (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars owner delete" on storage.objects;
create policy "avatars owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
