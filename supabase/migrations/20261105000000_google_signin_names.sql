-- =============================================================================
-- Project 30 — names for Google sign-in
--
-- Run after 20261104000000_calorie_tracker.sql, in the Supabase SQL editor.
-- Safe to re-run.
--
-- Email sign-up sends the name as `display_name`. Google sends it as `full_name`
-- (or `name`), so without this a Google user would be shown as the first part of
-- their email address. Everything else about handle_new_user is unchanged:
-- everyone starts as a member, and the level falls back to starter.
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta_level text := new.raw_user_meta_data->>'level';
  meta_name  text := nullif(btrim(coalesce(
                       new.raw_user_meta_data->>'display_name',
                       new.raw_user_meta_data->>'full_name',
                       new.raw_user_meta_data->>'name',
                       '')), '');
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
