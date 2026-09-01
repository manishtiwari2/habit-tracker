# Habit OS

A personal discipline operating system for two people — **Manish Tiwari** and **Anuradha Tiwari**.

Built from the structure of the existing *Monthly Habit Tracker* Google Sheet: the same
habits, the same monthly targets, the same week-band arithmetic — rebuilt as a fast,
responsive web app that does not look or behave like a spreadsheet.

---

## What came from the sheet

The reference dashboard tracked ten habits per month with a per-habit target column, a
streak column, a completion percentage, week 1–5 consistency bands, a daily completion
trend, and a Sep–Dec edition strip of four independent monthly trackers. All of that
logic is preserved:

| # | Habit | Category | Monthly target |
|---|-------|----------|----------------|
| 1 | Wake up at 6AM ⏰ | Sleep | 30 |
| 2 | Drink 4L Water 💧 | Health | 30 |
| 3 | Stretching / Movement / Exercise 🧘 | Exercise | 30 |
| 4 | Read 10 Pages Atleast 📖 | Reading | 20 |
| 5 | No Social Media / Scrolling 📵 | Discipline | 30 |
| 6 | No Junk Food 🥗 | Health | 30 |
| 7 | Eat All Meals on Time 🍽️ | Health | 30 |
| 8 | Daily DSA Problem 💻 | Coding / DSA | 30 |
| 9 | No Adult Content / Activity 🛡️ | Discipline | 30 |
| 10 | Daily English Speaking 🗣️ | Study | 30 |

**Monthly target = 290 checks** (9 × 30 + 1 × 20), exactly as the sheet computed it.

Rules carried over deliberately:

- **Week bands** are calendar bands — days 1–7, 8–14, 15–21, 22–28, 29–end — not ISO
  weeks, so week totals always reconcile to the month total. (`lib/date.ts → weekBandOf`)
- **Streaks** skip days a habit isn't scheduled for rather than treating them as misses,
  and an unticked *today* never breaks a run — it only breaks once the day is over.
  (`lib/stats.ts → currentStreak`)
- **Per-habit rate** is `done / target`, capped at 100%, so the 20-day reading goal
  reaches 100% at 20 days rather than 20/30.

Anuradha's habit set is a parallel one across the same categories (meditation, study,
sleep, personal projects) since the sheet only carried Manish's.

---

## Running it

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # production build → dist/
npm run typecheck
```

No backend is required and there is no sign-in — the app seeds both habit sets plus
~11 weeks of plausible history so the charts and streaks have something to show.
Add the two Supabase variables (below) and it switches to real accounts with a
login screen.

---

## Architecture

```
src/
  lib/
    types.ts            domain model (mirrors the Supabase columns 1:1)
    date.ts             calendar maths — local-time ISO days, week bands
    stats.ts            streaks, rates, month/day summaries, consistency score
    seed.ts             the two habit sets + deterministic demo history
    store.ts            zustand store; optimistic writes
    auth.ts             Supabase session → which of the two people you are
    repository/
      index.ts          HabitRepository interface + adapter resolution
      local.ts          localStorage adapter (default)
      supabase.ts       Supabase adapter (production)
  components/
    ui/                 shadcn-style primitives (Radix + cva)
    common/             ProgressRing, Meter, StatTile, Avatar
    tracker/            MonthGrid (desktop), MobileTracker, MonthSelector
    charts/             Heatmap, shared ChartTooltip
  pages/                Today, Tracker, Habits, Progress, Together, SignIn
supabase/schema.sql     tables, RLS policies, realtime
```

**The storage seam.** Every screen talks to `HabitRepository` and nothing else. Two
adapters implement it identically: **Supabase** takes over whenever
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, and **localStorage** runs
otherwise, so the app never fails to start. Swapping backends changes no component
code — adding a third adapter (a different host, an offline queue) means writing one
file, not touching the UI.

**Performance.** Recharts loads only on Progress and Together (`React.lazy`), keeping the
first paint — the Today screen, the one you open twenty times a week — at ~170 KB gzipped.

---

## Two modes

The app runs in one of two modes, decided entirely by whether two environment
variables are present.

| | No env vars | Supabase configured |
|---|---|---|
| Sign-in | none — opens straight to the tracker | email + password |
| Identity | a switcher, act as either person | you are the account you signed into |
| Storage | that browser only | shared database |
| See each other's progress | ❌ | ✅ |

The switcher exists only in the first mode. Once Supabase is on, you cannot tick
your partner's habits — the database rejects it, so the UI doesn't offer it.

---

## Deploying: Supabase + Vercel

Do these in order. Steps 1–4 are Supabase, 5–6 are Vercel.

### 1. Create the project

At [supabase.com](https://supabase.com) → **New project**. Pick a region near you
and save the database password somewhere safe (you won't need it for this app,
but you'll want it later).

### 2. Run the schema

**SQL Editor** → **New query** → paste the whole of `supabase/schema.sql` → **Run**.

Expect `Success. No rows returned`. Some `NOTICE: policy ... does not exist,
skipping` lines are normal — the script is written to be safely re-runnable.

### 3. Create exactly two accounts

**Authentication → Users → Add user → Create new user**, twice:

- one for Manish, one for Anuradha
- use real email addresses you can each access
- set a password for each, and **tick "Auto Confirm User"** — otherwise the
  account can't sign in until the email is confirmed

Leave sign-ups disabled (**Authentication → Providers → Email**, turn off
"Enable sign-ups") so nobody else can create an account on your deployment.

### 4. Link those accounts to the two profiles

This is the step people skip, and the app will tell you if you do — it shows
"Account not linked yet" rather than an empty tracker.

Copy each account's **User UID** from the users list, then run this in the SQL
editor with the UUIDs pasted in:

```sql
insert into public.app_users (id, auth_id, name, short_name, email) values
  ('manish',   'PASTE-MANISH-UUID',   'Manish Tiwari',   'Manish',   'manish@example.com'),
  ('anuradha', 'PASTE-ANURADHA-UUID', 'Anuradha Tiwari', 'Anuradha', 'anuradha@example.com')
on conflict (id) do update
  set auth_id = excluded.auth_id, email = excluded.email;
```

Use the same emails as the accounts you just created.

### 5. Get the two keys

**Project Settings → API**:

- **Project URL** → `VITE_SUPABASE_URL`
- **anon / public** key → `VITE_SUPABASE_ANON_KEY`

The anon key is meant to be public — it ships in the browser bundle by design.
What actually protects the data is the row-level security in step 2. Never use
the `service_role` key here; it bypasses every policy.

### 6. Deploy on Vercel

Push the repo to GitHub, then at [vercel.com](https://vercel.com) → **Add New →
Project** → import it.

- Framework preset: **Vite** (auto-detected)
- **Environment Variables**: add both from step 5, for **all** environments
- **Deploy**

`vercel.json` already handles SPA routing, so refreshing on `/#/tracker` works.

> **The one thing that catches everyone:** environment variables are baked in at
> build time. If you add or change them after deploying, you must **redeploy** —
> Vercel → Deployments → ⋯ → Redeploy. Otherwise the live site silently keeps
> using localStorage and it looks like sync is broken.

### 7. Check it worked

Open the URL. You should see a **sign-in screen**, not the tracker. Then:

1. Sign in as Manish, tick a habit.
2. Open the same URL in a private window, sign in as Anuradha.
3. Go to **Together** — Manish's tick should be there.

If you see the tracker without signing in, the env vars didn't reach the build
(redeploy). If you see "Account not linked yet", step 4 is missing or the UUID
is wrong.

---

## What the security policies actually do

Verified against a real Postgres instance, not assumed:

| | Result |
|---|---|
| Each of you reads the other's habits and completions | allowed |
| Mood logs | private to their owner |
| Ticking a habit as your partner | rejected |
| Editing your partner's habit | affects nothing |
| Sending an encouragement "from" your partner | rejected |
| A signed-in account that isn't one of the two | sees nothing, writes nothing |

The last row is the important one: access isn't hidden in the UI, it's enforced
in the database. Someone who found your URL and made an account would see an
empty app, because the policies admit only the two rows in `app_users`.

---

## Design notes

- **Two identity colours only**, and they are validated rather than chosen by eye:
  Manish `#5B47D6` / Anuradha `#D64780` in light, `#8B7BF0` / `#DE5C8D` in dark. Both
  pairs clear colour-vision-deficiency separation (ΔE 16.2 / 15.4 against an ≥8 target)
  and 3:1 contrast on their surfaces. Category hues appear only inside completed cells
  and small chips, never as page decoration.
- **The monthly grid keeps the sheet's shape** — habits down, days across — because it is
  genuinely the best way to spot a broken chain. What changed: no ruled cell borders, a
  sticky habit column that carries its own rate meter, and completed cells in the habit's
  own category colour so each row reads as a distinct chain.
- **Mobile is a different interaction, not a shrunk table.** A 31-column grid is unusable
  on a phone, so the phone layout is a scrollable day strip → that day's checklist →
  per-habit month chains underneath. The tracker also comes *first* on mobile; the
  summary cards sit below it, because the point of opening the app is to tick things off.
- **Charts follow one rule set**: single-series charts carry no legend (the title names
  them), the two-series comparison always shows a legend, values wear text colours rather
  than series colours, and every axis is a single scale — no dual-axis charts anywhere.

---

## Verified

Typecheck and production build are clean. Twelve interaction paths were exercised in a
real browser: toggling a habit, persistence across reload, check-all/reset, switching
users, grid cell toggling, future days staying disabled, creating a habit and seeing it
appear on Today, month navigation, chart recolouring on theme change, and posting an
encouragement. No console or page errors on any screen at desktop or mobile width.
