import type { AppData, Completion, Habit, HabitStats, MonthKey, UserId } from "./types";
import {
  dayOfWeek,
  fromISODate,
  monthDays,
  toISODate,
  todayISO,
  weekBands,
  isFuture,
} from "./date";

/** Fast membership set: `habitId|date`. */
export function completionSet(completions: Completion[]): Set<string> {
  return new Set(completions.map((c) => `${c.habitId}|${c.date}`));
}

export function isDone(set: Set<string>, habitId: string, date: string): boolean {
  return set.has(`${habitId}|${date}`);
}

/** Is this habit expected on this day at all? */
export function isScheduled(habit: Habit, date: string): boolean {
  if (habit.frequency.kind === "weekly") {
    return habit.frequency.daysOfWeek.includes(dayOfWeek(date));
  }
  return true;
}

export function activeHabits(data: AppData, userId: UserId): Habit[] {
  return data.habits
    .filter((h) => h.userId === userId && h.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function allHabits(data: AppData, userId: UserId): Habit[] {
  return data.habits.filter((h) => h.userId === userId).sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Consecutive completed scheduled days ending today. A day that isn't
 * scheduled is skipped rather than treated as a miss, and today counts as
 * "not yet missed" until it's over — so an unchecked today never breaks a run.
 */
export function currentStreak(habit: Habit, set: Set<string>, endISO = todayISO()): number {
  let streak = 0;
  const cursor = fromISODate(endISO);
  const createdISO = (habit.createdAt || "").slice(0, 10);

  // Grace: if today isn't ticked yet, measure the run ending yesterday.
  if (!isDone(set, habit.id, endISO)) cursor.setDate(cursor.getDate() - 1);

  for (let guard = 0; guard < 3650; guard++) {
    const iso = toISODate(cursor);
    if (createdISO && iso < createdISO) break;
    if (isScheduled(habit, iso)) {
      if (!isDone(set, habit.id, iso)) break;
      streak++;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function longestStreak(habit: Habit, completions: Completion[]): number {
  const dates = Array.from(
    new Set(
      completions
        .filter((c) => c.habitId === habit.id && !isFuture(c.date))
        .map((c) => c.date),
    ),
  ).sort();
  if (!dates.length) return 0;

  const set = new Set(dates);
  let best = 0;
  let run = 0;
  const cursor = fromISODate(dates[0]);
  const end = fromISODate(dates[dates.length - 1]);

  while (cursor <= end) {
    const iso = toISODate(cursor);
    if (isScheduled(habit, iso)) {
      if (set.has(iso)) {
        run++;
        best = Math.max(best, run);
      } else {
        run = 0;
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  const fullSet = completionSet(completions);
  return Math.max(best, currentStreak(habit, fullSet));
}

/** Per-habit numbers for one month, mirroring the sheet's habit rows. */
export function habitStatsForMonth(
  habit: Habit,
  completions: Completion[],
  key: MonthKey,
): HabitStats {
  const days = monthDays(key);
  const set = completionSet(completions);
  const done = days.filter((d) => isDone(set, habit.id, d)).length;
  const scheduledCount = days.filter((d) => isScheduled(habit, d)).length;
  const target =
    habit.frequency.kind === "custom"
      ? Math.min(habit.targetDays, scheduledCount)
      : scheduledCount;

  return {
    habit,
    done,
    target,
    rate: target > 0 ? Math.min(1, done / target) : 0,
    currentStreak: currentStreak(habit, set),
    longestStreak: longestStreak(habit, completions),
  };
}

export interface MonthSummary {
  done: number;
  target: number;
  pct: number;
  perHabit: HabitStats[];
  /** Week 1–5 bands, exactly as the sheet groups them. */
  weeks: { band: number; done: number; target: number; pct: number }[];
  maxStreak: number;
}

export function monthSummary(
  data: AppData,
  userId: UserId,
  key: MonthKey,
): MonthSummary {
  const habits = activeHabits(data, userId);
  const completions = data.completions.filter((c) => c.userId === userId);
  const set = completionSet(completions);
  const perHabit = habits.map((h) => habitStatsForMonth(h, completions, key));

  const done = perHabit.reduce((a, s) => a + s.done, 0);
  const target = perHabit.reduce((a, s) => a + s.target, 0);

  const weeks = weekBands(key).map(({ band, days }) => {
    let d = 0;
    let t = 0;
    for (const habit of habits) {
      for (const day of days) {
        if (!isScheduled(habit, day)) continue;
        t++;
        if (isDone(set, habit.id, day)) d++;
      }
    }
    return { band, done: d, target: t, pct: t ? d / t : 0 };
  });

  return {
    done,
    target,
    pct: target ? done / target : 0,
    perHabit,
    weeks,
    maxStreak: perHabit.reduce((a, s) => Math.max(a, s.currentStreak), 0),
  };
}

export interface DaySummary {
  date: string;
  done: number;
  total: number;
  pct: number;
  doneHabits: Habit[];
  remainingHabits: Habit[];
}

export function daySummary(data: AppData, userId: UserId, date: string): DaySummary {
  const habits = activeHabits(data, userId).filter((h) => isScheduled(h, date));
  const set = completionSet(data.completions.filter((c) => c.userId === userId));
  const doneHabits = habits.filter((h) => isDone(set, h.id, date));
  const remainingHabits = habits.filter((h) => !isDone(set, h.id, date));

  return {
    date,
    done: doneHabits.length,
    total: habits.length,
    pct: habits.length ? doneHabits.length / habits.length : 0,
    doneHabits,
    remainingHabits,
  };
}

/** Completion ratio for each given day — the sheet's daily trend line. */
export function dailySeries(
  data: AppData,
  userId: UserId,
  days: string[],
): { date: string; pct: number; done: number; total: number; future: boolean }[] {
  const habits = activeHabits(data, userId);
  const set = completionSet(data.completions.filter((c) => c.userId === userId));

  return days.map((date) => {
    const scheduled = habits.filter((h) => isScheduled(h, date));
    const done = scheduled.filter((h) => isDone(set, h.id, date)).length;
    return {
      date,
      done,
      total: scheduled.length,
      pct: scheduled.length ? done / scheduled.length : 0,
      future: isFuture(date),
    };
  });
}

/**
 * A single 0–100 number for "how reliable have you been lately", weighted
 * toward the recent past so a good week can actually move it.
 */
export function consistencyScore(data: AppData, userId: UserId, window = 30): number {
  const habits = activeHabits(data, userId);
  if (!habits.length) return 0;

  const set = completionSet(data.completions.filter((c) => c.userId === userId));
  const today = todayISO();
  let weighted = 0;
  let weightTotal = 0;

  const cursor = fromISODate(today);
  for (let i = 0; i < window; i++) {
    const iso = toISODate(cursor);
    const scheduled = habits.filter((h) => isScheduled(h, iso));
    if (scheduled.length) {
      const done = scheduled.filter((h) => isDone(set, h.id, iso)).length;
      // Linear recency weight: today counts `window` times a day at the edge.
      const w = window - i;
      weighted += (done / scheduled.length) * w;
      weightTotal += w;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return weightTotal ? Math.round((weighted / weightTotal) * 100) : 0;
}

/** Month-over-month totals for the comparison strip. */
export function monthComparison(
  data: AppData,
  userId: UserId,
  keys: MonthKey[],
): { key: MonthKey; done: number; target: number; pct: number }[] {
  return keys.map((key) => {
    const s = monthSummary(data, userId, key);
    return { key, done: s.done, target: s.target, pct: s.pct };
  });
}

export function recentActivity(
  data: AppData,
  userId: UserId,
  limit = 6,
): { date: string; habit: Habit }[] {
  const habitById = new Map(data.habits.map((h) => [h.id, h]));
  return data.completions
    .filter((c) => c.userId === userId && !isFuture(c.date))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, limit)
    .map((c) => ({ date: c.date, habit: habitById.get(c.habitId)! }))
    .filter((x) => Boolean(x.habit));
}
