# Project 30

A 30-day discipline challenge for a cohort — built for Manish and Anuradha first, and
shaped to run up to ~150 participants. Everyone follows the same rulebook: five daily
wins, five non-negotiables, three levels, and a bad-day clause that keeps a hard day from
becoming a zero. Points, streaks, badges and a weekly leaderboard make the month legible.
The habit tracker, goals and monthly grid from the original Habit OS still sit underneath,
so nothing that worked before was lost.

Challenge window: **1–30 November 2026** (`P30_START` / `P30_END` in `src/lib/p30.ts`).
Late joiners can start up to 1 Dec and still finish inside the year.

---

## What the app does

| Screen | Route | Purpose |
|---|---|---|
| Today | `#/today` | Day focus, action checklist, quick check-in |
| Project 30 | `#/challenge` | Nightly 5-pillar check-in, commitment, Day 0/30 baselines, playbook |
| Badges & Points | `#/badges` | Season points, streaks, badge wall, point ledger, 4-week arc |
| Leaderboard | `#/leaderboard` | Weekly (Mon–Sun) and season rankings across the cohort |
| Monthly Tracker | `#/tracker` | The original habit grid — habits down, days across |
| Habits | `#/habits` | Personal habit editor (+ private commitments, an admin-only tab) |
| Progress | `#/progress` | Charts: consistency, streak history, mood |
| Community | `#/together` | Buddy pairing head-to-head + group cheer feed |
| Goals | `#/goals` | Goal tracker with amounts, target dates and badges |
| Cohort admin | `#/admin` | Level / role / buddy editor for every participant, feed moderation |

Admin screens are hidden from the nav and blocked at the route — and the database
enforces the same rule independently (see *Security*).

---

## Running it

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # production build → dist/
npm run typecheck
```

No backend is required. In demo mode there is no sign-in: the app seeds a five-person
cohort plus plausible check-in history so the leaderboards, badges and charts have
something to show, and a "viewing as" switcher lets one device try every seat. Add the two
Supabase variables (below) and it becomes a real multi-user app with a login screen.

---

## Architecture

```
src/
  lib/
    types.ts            domain model (mirrors the Supabase columns 1:1)
    p30.ts              the rulebook: levels, pillars, non-negotiables, week arc, dates
    scoring.ts          points, streaks, badges, leaderboards — pure functions, no I/O
    date.ts             calendar maths — local-time ISO days, week bands
    stats.ts            habit streaks, rates, month/day summaries
    seed.ts             demo cohort + deterministic history
    store.ts            zustand store; optimistic writes with rollback
    auth.ts             Supabase session → which participant you are
    useRoute.ts         hash router
    repository/
      index.ts          HabitRepository interface + adapter resolution
      local.ts          localStorage adapter (default)
      supabase.ts       Supabase adapter (production)
  components/
    ui/                 shadcn-style primitives (Radix + cva)
    common/             ProgressRing, Meter, StatTile, Avatar
    challenge/          check-in sheet, commitment, baselines, playbook
    tracker/            MonthGrid (desktop), MobileTracker, MonthSelector
    charts/             Heatmap, shared ChartTooltip
  pages/                one file per route above
supabase/
  migrations/           run in order: 20261101000000_init.sql (tables, RLS), 20261103000000_launch_hardening.sql,
                        20261104000000_calorie_tracker.sql (private food log + calorie settings)
  verify.sql            read-only audit of what the live database actually has
  tests/                leaderboard_and_permissions.sql: tries to break the rules, then rolls back
  cron.sql              nightly reminder schedule (pg_cron → Edge Function)
  functions/daily-reminder/   cohort nudge emails + admin digest
```

**The storage seam.** Every screen talks to `HabitRepository` and nothing else. Two
adapters implement it identically: **Supabase** takes over whenever
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, and **localStorage** runs
otherwise, so the app never fails to start. Swapping backends changes no component code —
adding a third adapter (another host, an offline queue) means writing one file.

**Points are derived, never stored.** `scoring.ts` recomputes every participant's points,
streaks and badges from their check-ins on the fly. There is no `point_events` or
`user_badges` table that can drift out of sync, and correcting a check-in instantly fixes
the leaderboard. The cost is one pass over the cohort's check-ins per render — fine at
this scale, since they are loaded anyway.

**Performance.** Recharts loads only on Progress (`React.lazy`); Challenge, Badges,
Leaderboard, Together and Admin are lazy too, keeping the first paint small on a phone
connection.

---

## The scoring model

A single day can earn:

| Source | Points |
|---|---|
| Each of the 5 daily wins | 10 (5 if logged as a bad day) |
| Each of the 5 non-negotiables | 5 |
| Perfect day — all wins + all non-negotiables, not a bad day | 15 |
| Streak bonus, clean days only | +1 per consecutive day, capped at 10 |
| Milestone — clean on day 7 / 14 / 21 / 30 | 50 / 100 / 150 / 300 |
| Badges | 25–100 each, awarded once |

Thirteen badges span streak, consistency, discipline, milestone and grit. A **clean day**
is all five wins; a **perfect day** adds all five non-negotiables. An unchecked *today*
never breaks a streak — only a finished, missed day does.

The weekly leaderboard ranks the calendar week (Monday 00:00 → Sunday), deliberately
separate from the challenge's own four-week arc.

---

## What carried over from the spreadsheet

The original *Monthly Habit Tracker* drove the habits side, and its arithmetic is intact:

- **Week bands** are calendar bands — days 1–7, 8–14, 15–21, 22–28, 29–end — not ISO
  weeks, so week totals always reconcile to the month total (`lib/date.ts → weekBandOf`).
- **Habit streaks** skip days a habit isn't scheduled for instead of counting them as
  misses, and an unticked today never breaks a run (`lib/stats.ts → currentStreak`).
- **Per-habit rate** is `done / target`, capped at 100%, so a 20-day reading goal hits
  100% at 20 days rather than 20/30.

---

## Two modes

Which mode runs is decided entirely by whether two environment variables are present.

| | No env vars | Supabase configured |
|---|---|---|
| Sign-in | none — opens straight into the demo | email + password, open signup |
| Identity | a "viewing as" switcher across the demo cohort | you are the account you signed into |
| Storage | that browser only | shared database |
| Cohort features | simulated | real — leaderboard, feed, buddy |

Once Supabase is on you cannot act as another participant: the database rejects the write,
so the UI doesn't offer it.

---

## Deploying: Supabase + Vercel

### 1. Create the project and run the schema

At [supabase.com](https://supabase.com) → **New project**. Then, in **SQL Editor** → **New
query**, paste and **Run** each file in `supabase/migrations/`, in order:
`20261101000000_init.sql`, then `20261103000000_launch_hardening.sql`. Later changes ship as new files with a newer timestamp.

Expect `Success. No rows returned`. `NOTICE: policy ... does not exist, skipping` lines
are normal — the scripts are written to be safely re-run, and contain no `drop table`,
`delete` or `truncate`, so existing rows are never touched.

One exception: a database that already ran the *two-person* schema cannot be upgraded by
re-running this file. The old tables key everything by `text` user ids, the new ones by
`uuid`, and `create table if not exists` never changes a column type — so the script
appears to succeed and then every insert fails. This project is new, so it does not apply
to you; `verify.sql` query 7 detects it, and its trailing comment lists the drop order if
you ever hit it.

### 2. Check what actually landed

Run `supabase/verify.sql`. It reports which tables exist, whether RLS is on, whether
`public_profiles` leaks email, whether the feed accepts broadcast rows, whether any `text`
user ids survived from the old schema, and how many profiles and check-ins are live. Worth
running before concluding that sync is broken.

### 3. Set the admin account

Everyone who signs up is a `member`. Sign up once in the app with your own email, then
make yourself admin in **SQL Editor**:

```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```

Later promotions happen in **Cohort admin**. The `guard_profile_update` trigger means only
an admin (or the SQL editor) can ever change a role, ban a user or edit `joined_at` — a
hand-edited REST call cannot. Turn **Confirm email** on first, so nobody can sign up with
an address that is not theirs.

### 4. Leave sign-ups open

**Authentication → Providers → Email → Enable sign-ups** stays on; the cohort joins
itself. New accounts get a profile row from the trigger, and the app back-fills one at
first sign-in if it is somehow missing.

### 5. Get the two keys

**Project Settings → API**:

- **Project URL** → `VITE_SUPABASE_URL`
- **anon / public** key → `VITE_SUPABASE_ANON_KEY`

The anon key is meant to be public — it ships in the browser bundle by design. What
protects the data is the row-level security from step 1. Never use the `service_role` key
here; it bypasses every policy.

### 6. Deploy on Vercel

Push the repo to GitHub, then [vercel.com](https://vercel.com) → **Add New → Project** →
import it.

- Framework preset: **Vite** (auto-detected)
- **Environment Variables**: both from step 5, for **all** environments
- **Deploy**

`vercel.json` already handles SPA routing, so refreshing on `/#/tracker` works.

> **The one thing that catches everyone:** environment variables are baked in at build
> time. Add or change them after deploying and you must **redeploy** — otherwise the live
> site silently keeps using localStorage and sync looks broken.

### 7. Nightly reminder (optional)

```bash
supabase functions deploy daily-reminder
supabase secrets set RESEND_API_KEY=... RESEND_FROM="Project 30 <mail@yourdomain>" APP_URL=https://your-app
```

Then run `supabase/cron.sql` in the SQL editor, after replacing the `<PROJECT_REF>` and
`<SERVICE_ROLE_KEY>` tokens. The file deliberately ships with no real key — the
service-role key bypasses every policy, so keep the filled-in copy out of git.

At 22:15 IST, anyone who has not logged the day gets a personal email with their streak on
the line; the admin optionally gets one WhatsApp line with the cohort number.

### 8. Check it worked

Open the URL. You should see a **sign-in screen**, not the tracker. Then:

1. Sign in as the admin, tick a habit and post a cheer to the group feed.
2. Open the same URL in a private window, sign in as a second account.
3. **Leaderboard** should rank both; **Community** should show the feed post.

If you see the tracker without signing in, the env vars didn't reach the build (redeploy).

---

## What the security policies actually do

| | Result |
|---|---|
| Read the roster for leaderboards / feed | allowed, via the `public_profiles` view — no email exposed, banned users hidden |
| Read another participant's habits or completions | admin only |
| Read another participant's check-ins | score fields only (wins, non-negotiables, day), via `leaderboard_checkins`; journal, notes and mood stay private |
| Submit a check-in for a future day, a wrong day number, or a day older than 2 days | rejected by a trigger |
| Edit your own `banned`, `joined_at`, `email` or `role`, or lower your level | rejected by a trigger |
| Anything while logged out | nothing is readable |
| Mood logs | strictly private to their owner |
| Write a check-in or habit as somebody else | rejected |
| Send an encouragement "from" your partner | rejected |
| Delete someone else's feed post | admin only |
| Change anyone's `role` | admin only — by policy *and* trigger |
| A banned account | can read but every write is rejected |

Access is not hidden in the UI, it is enforced in the database. The roster goes through a
view rather than a widened `profiles` policy, because 150 people need to see each other's
names and levels while emails stay private.

Private journal-style data (personal commitments and reflections) never leaves the device
and is namespaced per participant, so two people sharing a browser cannot read each
other's entries.

---

## Design notes

- **Identity colours are validated, not chosen by eye.** The two founders keep
  `#5B47D6` / `#D64780` in light and `#8B7BF0` / `#DE5C8D` in dark — both pairs clear
  colour-vision-deficiency separation and 3:1 contrast on their surfaces. Beyond them each
  participant hashes to one of twelve accent hues (`utils.ts → accentVarFor`), so a large
  cohort still gets stable, distinguishable colours. Category hues appear only inside
  completed cells and small chips, never as page decoration.
- **The monthly grid keeps the sheet's shape** — habits down, days across — because it is
  genuinely the best way to spot a broken chain. What changed: no ruled cell borders, a
  sticky habit column carrying its own rate meter, and completed cells in the habit's own
  category colour so each row reads as a distinct chain.
- **Mobile is a different interaction, not a shrunk table.** A 31-column grid is unusable
  on a phone, so the phone layout is a scrollable day strip → that day's checklist →
  per-habit month chains underneath. The tracker comes *first* on mobile, because the
  point of opening the app is to tick things off.
- **Charts follow one rule set**: single-series charts carry no legend (the title names
  them), the two-series comparison always shows a legend, values wear text colours rather
  than series colours, and every axis is a single scale — no dual-axis charts anywhere.

---

## Verified

Typecheck and the production build are clean. Exercised in a real browser: the nightly
check-in flow, points/streak/badge recomputation against a hand-checked fixture, weekly vs
season leaderboard ordering, buddy pairing and the group feed, the admin gate in both
directions, level/role/buddy writes and feed deletion with persistence confirmed in
storage, and per-participant isolation of private commitments. No console or page errors on
any screen at desktop or mobile width.
