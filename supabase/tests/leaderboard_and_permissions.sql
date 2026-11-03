-- =============================================================================
-- Project 30 — leaderboard and permissions test
--
-- Paste the whole file into the Supabase SQL editor and run it ONCE.
--
-- It creates three throwaway users, acts as each of them and tries to break the
-- rules. It always ends by raising an error that carries the report, which rolls
-- back everything it created, so nothing is left in your database.
--
-- Expected result: an error whose message starts with  "TEST REPORT"  and has
-- only PASS lines and "FAILED: 0". A SKIP line is fine (it means today is outside
-- the 30 day window, so the date checks cannot run).
-- =============================================================================
do $$
declare
  a uuid := gen_random_uuid();   -- starter,  perfect check-in
  b uuid := gen_random_uuid();   -- standard, partial check-in
  c uuid := gen_random_uuid();   -- athlete,  no check-ins yet
  s date;                        -- challenge start
  len int;                       -- challenge length
  today date;
  dayno int;
  n int;
  ok boolean;
  msg text;
  report text := E'\n';
begin
  select start_date, length_days into s, len from public.challenge_settings where id;
  today := (now() at time zone 'Asia/Kolkata')::date;
  dayno := today - s + 1;

  -- Three users. The signup trigger creates their profiles.
  insert into auth.users (id, email, raw_user_meta_data, aud, role) values
    (a, 'rls-a@example.test', '{"display_name":"RLS A","level":"starter"}',  'authenticated', 'authenticated'),
    (b, 'rls-b@example.test', '{"display_name":"RLS B","level":"standard"}', 'authenticated', 'authenticated'),
    (c, 'rls-c@example.test', '{"display_name":"RLS C","level":"athlete"}',  'authenticated', 'authenticated');

  -- Seed check-ins directly (we are the table owner here, so RLS does not apply).
  insert into public.check_ins (user_id, date, day, level, wins, non_negotiables, journal, win_of_day)
  values
    (a, s, 1, 'starter',
       '{"body":true,"fuel":true,"mind":true,"build":true,"document":true}',
       '{"wake":true,"sleep":true,"phone":true,"checkin":true,"never-twice":true}',
       '["PRIVATE JOURNAL"]', 'PRIVATE NOTE'),
    (b, s, 1, 'standard',
       '{"body":true,"fuel":false,"mind":true,"build":false,"document":false}',
       '{"wake":true}', null, null);

  -- ---------------------------------------------------------------- as B ----
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.leaderboard_checkins where user_id in (a, b);
  report := report || case when n = 2 then 'PASS ' else 'FAIL ' end
    || 'a member sees everyone''s score rows on the leaderboard (got ' || n || E', want 2)\n';

  select count(*) into n from public.check_ins where user_id in (a, b);
  report := report || case when n = 1 then 'PASS ' else 'FAIL ' end
    || 'a member can read only their own full check-in (got ' || n || E', want 1)\n';

  select count(*) into n from public.public_profiles where id in (a, b, c);
  report := report || case when n = 3 then 'PASS ' else 'FAIL ' end
    || 'a member sees every participant name in the roster (got ' || n || E', want 3)\n';

  select count(*) into n from public.profiles where id = a;
  report := report || case when n = 0 then 'PASS ' else 'FAIL ' end
    || E'a member cannot read another person''s full profile row\n';

  ok := false;
  begin update public.profiles set banned = true where id = b;
  exception when others then ok := true; end;
  report := report || case when ok then 'PASS ' else 'FAIL ' end || E'a member cannot unban or ban themselves\n';

  ok := false;
  begin update public.profiles set role = 'admin' where id = b;
  exception when others then ok := true; end;
  report := report || case when ok then 'PASS ' else 'FAIL ' end || E'a member cannot make themselves admin\n';

  ok := false;
  begin update public.profiles set joined_at = now() - interval '90 days' where id = b;
  exception when others then ok := true; end;
  report := report || case when ok then 'PASS ' else 'FAIL ' end || E'a member cannot change their join date\n';

  ok := true;
  begin update public.profiles set level = 'athlete' where id = b;
  exception when others then ok := false; end;
  report := report || case when ok then 'PASS ' else 'FAIL ' end || E'a member can move their level up\n';

  -- ---------------------------------------------------------------- as C ----
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);

  ok := false;
  begin update public.profiles set level = 'starter' where id = c;
  exception when others then ok := true; end;
  report := report || case when ok then 'PASS ' else 'FAIL ' end || E'a member cannot lower their level\n';

  if dayno between 1 and len then
    ok := false; msg := '';
    begin
      insert into public.check_ins (user_id, date, day, level, wins, non_negotiables)
      values (c, today, least(dayno + 1, 30), 'athlete', '{}', '{}');
    exception when others then ok := true; msg := sqlerrm; end;
    report := report || case when ok then 'PASS ' else 'FAIL ' end
      || E'a check-in with the wrong day number is rejected\n';

    ok := false;
    begin
      insert into public.check_ins (user_id, date, day, level, wins, non_negotiables)
      values (c, today + 3, least(dayno + 3, 30), 'athlete', '{}', '{}');
    exception when others then ok := true; end;
    report := report || case when ok then 'PASS ' else 'FAIL ' end
      || E'a check-in for a future day is rejected\n';

    if today - 5 >= s then
      ok := false;
      begin
        insert into public.check_ins (user_id, date, day, level, wins, non_negotiables)
        values (c, today - 5, dayno - 5, 'athlete', '{}', '{}');
      exception when others then ok := true; end;
      report := report || case when ok then 'PASS ' else 'FAIL ' end
        || E'a check-in older than 2 days is rejected\n';
    else
      report := report || E'SKIP back-fill test (challenge is less than 5 days old)\n';
    end if;

    ok := true;
    begin
      insert into public.check_ins (user_id, date, day, level, wins, non_negotiables)
      values (c, today, dayno, 'athlete', '{"body":true}', '{}');
    exception when others then ok := false; msg := sqlerrm; end;
    report := report || case when ok then 'PASS ' else 'FAIL ' end
      || E'a correct check-in for today is accepted' || case when ok then '' else ' (' || msg || ')' end || E'\n';
  else
    report := report || E'SKIP date checks (today is outside the challenge window)\n';
  end if;

  -- ------------------------------------------------------- as logged out ----
  reset role;
  set local role anon;

  ok := false;
  begin perform 1 from public.leaderboard_checkins limit 1;
  exception when others then ok := true; end;
  report := report || case when ok then 'PASS ' else 'FAIL ' end || E'logged-out visitors cannot read the leaderboard\n';

  ok := false;
  begin perform 1 from public.profiles limit 1;
  exception when others then ok := true; end;
  report := report || case when ok then 'PASS ' else 'FAIL ' end || E'logged-out visitors cannot read profiles\n';

  -- ----------------------------------------------------- back as the owner ----
  reset role;

  select count(*) into n
  from information_schema.columns
  where table_schema = 'public' and table_name = 'leaderboard_checkins'
    and column_name in ('journal', 'win_of_day', 'hardest_moment', 'mood');
  report := report || case when n = 0 then 'PASS ' else 'FAIL ' end
    || E'the leaderboard view carries no journal, notes or mood\n';

  select count(*) into n
  from information_schema.columns
  where table_schema = 'public' and table_name = 'public_profiles' and column_name = 'email';
  report := report || case when n = 0 then 'PASS ' else 'FAIL ' end || E'the roster view does not expose email addresses\n';

  -- A banned user disappears from the roster and cannot write.
  update public.profiles set banned = true where id = c;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.public_profiles where id = c;
  report := report || case when n = 0 then 'PASS ' else 'FAIL ' end || E'a banned user is hidden from the roster\n';

  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  ok := false;
  begin insert into public.encouragements (from_user_id, message) values (c, 'hi');
  exception when others then ok := true; end;
  report := report || case when ok then 'PASS ' else 'FAIL ' end || E'a banned user cannot post to the feed\n';

  reset role;

  report := report || 'FAILED: ' || ((length(report) - length(replace(report, 'FAIL ', ''))) / 5)::text;

  -- Raising an error rolls back every row created above.
  raise exception 'TEST REPORT%', report;
end $$;
