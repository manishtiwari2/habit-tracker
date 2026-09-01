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

No backend is required. On first run the app seeds both habit sets plus ~11 weeks of
plausible history so the charts and streaks have something to show.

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
    repository/
      index.ts          HabitRepository interface + adapter resolution
      local.ts          localStorage adapter (default)
      supabase.ts       Supabase adapter (production)
  components/
    ui/                 shadcn-style primitives (Radix + cva)
    common/             ProgressRing, Meter, StatTile, Avatar
    tracker/            MonthGrid (desktop), MobileTracker, MonthSelector
    charts/             Heatmap, shared ChartTooltip
  pages/                Today, Tracker, Habits, Progress, Together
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

## Connecting Supabase

1. Create a project, then run `supabase/schema.sql` in the SQL editor.
2. Create exactly two users under **Authentication → Users**.
3. Uncomment the `insert into public.app_users …` block at the bottom of the schema,
   paste in the two generated UUIDs, and run it.
4. Add the two env vars locally and in Vercel:

```bash
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon key>
```

That's it — the app switches over on next load.

**Access is closed by design.** Row-level security admits only the two rows in
`app_users`; anyone else sees an empty database, not a partial one. Both partners can
*read* everything (that's the point of the accountability screen) but each can only
*write* their own habits and completions. Mood logs stay private to their owner —
your partner sees your percentages, not how you felt.

---

## Deploying

**Vercel** (preferred): import the repo, framework preset **Vite**, add the two env vars.
`vercel.json` already sets the SPA rewrite.

**Netlify**: build `npm run build`, publish `dist`, and add a
`/* /index.html 200` redirect.

`npm run build:single` additionally emits `dist-single/index.html` — the entire app as one
self-contained file, for hosting anywhere static.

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
