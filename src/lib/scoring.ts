/**
 * Project 30 scoring engine — points, streaks and badges.
 *
 * Everything here is a pure function over a participant's check-ins. Nothing is
 * persisted: the leaderboard and every stats view derive from the same `checkIns`
 * the Challenge page writes, so a point total can never drift from what someone
 * actually ticked. The cohort is ~150 people, so recomputing all of them
 * (O(total check-ins)) per render is cheap.
 *
 * Rules (streak-boosted, per the rulebook):
 *  - each Daily Win landed at the chosen level:   10 pts
 *  - on a Bad day the Starter version counts, so: 5 pts / win
 *  - each non-negotiable kept:                    5 pts
 *  - Perfect day (all 5 wins, not a Bad day, all 5 ground rules): +15
 *  - streak multiplier on a Clean day (all 5 wins): the day's wins + ground
 *    rules + perfect bonus are multiplied by x1.1 (3+ days), x1.25 (7+) or
 *    x1.5 (14+). The extra shows up as the "streak" line of the breakdown.
 *  - milestone beat (Day 7/14/21/30 held Clean):  +50 / +100 / +150 / +300
 *  - each badge, folded into the day it first unlocked:            +25…+100
 */

import type { AppData, CheckIn, UserId, WinPillar } from "./types";
import {
  CHALLENGE_LENGTH,
  MILESTONES,
  NON_NEGOTIABLES,
  P30_START,
  PILLARS,
  p30Date,
  p30DayNumber,
  p30Week,
} from "./p30";
import { todayISO } from "./date";

/* -------------------------------------------------------------------------- */
/* Day-level rules                                                             */
/* -------------------------------------------------------------------------- */

function winCount(c: CheckIn): number {
  return PILLARS.reduce((n, p) => n + (c.wins?.[p.id] ? 1 : 0), 0);
}

function nonNegCount(c: CheckIn): number {
  return NON_NEGOTIABLES.reduce((n, k) => n + (c.nonNegotiables?.[k.id] ? 1 : 0), 0);
}

/** A Clean day is all 5 Daily Wins (Bad-day Starter versions still count). */
function isClean(c: CheckIn): boolean {
  return winCount(c) === PILLARS.length;
}

/** A Perfect day: Clean, not flagged Bad, and every ground rule kept. */
function isPerfect(c: CheckIn): boolean {
  return isClean(c) && !c.badDay && nonNegCount(c) === NON_NEGOTIABLES.length;
}

/* -------------------------------------------------------------------------- */
/* Challenge weeks                                                             */
/* -------------------------------------------------------------------------- */

/** How many weeks the leaderboard offers: Days 1-7, 8-14, 15-21 and 22-30. */
export const WEEK_COUNT = 4;

/** The days a challenge week covers. The last week runs on to Day 30. */
export function weekRange(week: number): ScoreRange {
  const w = Math.max(1, Math.min(week, WEEK_COUNT));
  return { from: (w - 1) * 7 + 1, to: w === WEEK_COUNT ? CHALLENGE_LENGTH : w * 7 };
}

/**
 * The week the app calls "this week" on `iso`: the week that Day N belongs to,
 * the first week before the challenge starts, the last week once it is over.
 */
export function currentChallengeWeek(iso: string = todayISO()): number {
  const day = p30DayNumber(iso);
  if (day != null) return p30Week(day);
  return iso < P30_START ? 1 : WEEK_COUNT;
}

/** Clean-day streak length that unlocks each multiplier, highest first. */
export const STREAK_TIERS: { minStreak: number; multiplier: number }[] = [
  { minStreak: 14, multiplier: 1.5 },
  { minStreak: 7, multiplier: 1.25 },
  { minStreak: 3, multiplier: 1.1 },
];

/** The multiplier earned by a run of `streak` consecutive Clean days (1 = none). */
export function streakMultiplier(streak: number): number {
  return STREAK_TIERS.find((t) => streak >= t.minStreak)?.multiplier ?? 1;
}

const MILESTONE_VALUE: Record<number, number> = { 7: 50, 14: 100, 21: 150, 30: 300 };
const MILESTONE_DAYS = new Set(MILESTONES.map((m) => m.day));

/* -------------------------------------------------------------------------- */
/* Badges                                                                      */
/* -------------------------------------------------------------------------- */

export type BadgeCategory = "streak" | "consistency" | "discipline" | "milestone" | "grit";

export interface P30BadgeDef {
  id: string;
  title: string;
  description: string;
  emoji: string;
  category: BadgeCategory;
  /** One-off points folded into the day the badge first unlocked. */
  points: number;
}

/**
 * Snapshot of the cumulative state a badge predicate reads. Rebuilt each day.
 */
interface BadgeCtx {
  day: number;
  clean: boolean;
  streak: number;
  bestStreak: number;
  cleanDays: number;
  perfectDays: number;
  badClean: number;
  documentWins: number;
  bestMonkRun: number;
  maxPerfectInWeek: number;
  earned: Set<string>;
}

/**
 * The badge set, in evaluation order. `triple_threat` is deliberately last so it
 * can read whether the three badges it depends on have already unlocked.
 */
export const P30_BADGES: P30BadgeDef[] = [
  { id: "first_clean", title: "Day One Down", description: "Bank your first Clean day — all 5 wins.", emoji: "🔥", category: "milestone", points: 25 },
  { id: "streak_3", title: "Hat Trick", description: "String 3 Clean days in a row.", emoji: "🎯", category: "streak", points: 40 },
  { id: "streak_7", title: "Week One Winner", description: "A full 7-day Clean streak.", emoji: "⚡", category: "streak", points: 75 },
  { id: "streak_14", title: "Fortnight Force", description: "14 Clean days without a break.", emoji: "💪", category: "streak", points: 100 },
  { id: "streak_30", title: "Iron Will", description: "The whole month — 30 Clean days.", emoji: "🏆", category: "streak", points: 100 },
  { id: "perfect_5", title: "Perfect Five", description: "5 Perfect days: wins + every ground rule.", emoji: "✨", category: "discipline", points: 60 },
  { id: "bad_day_warrior", title: "Bad Day Warrior", description: "Kept a Clean day on a Bad day, 3 times.", emoji: "🌧️", category: "grit", points: 50 },
  { id: "half_clean", title: "Halfway Hero", description: "14 Clean days banked by the Day 14 hump.", emoji: "⛰️", category: "milestone", points: 40 },
  { id: "documentarian", title: "Show Your Work", description: "Landed the Document win 10 times.", emoji: "📣", category: "consistency", points: 40 },
  { id: "monk_mode", title: "Monk Mode", description: "Early wake + no-phone, 7 days straight.", emoji: "🧘", category: "discipline", points: 60 },
  { id: "flawless_week", title: "Flawless Week", description: "7 Perfect days inside one challenge week.", emoji: "💎", category: "discipline", points: 100 },
  { id: "finisher", title: "Finisher", description: "Closed out Day 30 Clean.", emoji: "🎖️", category: "milestone", points: 100 },
  { id: "triple_threat", title: "Triple Threat", description: "Held Week One Winner, Perfect Five and Bad Day Warrior at once.", emoji: "👑", category: "grit", points: 100 },
];

const BADGE_BY_ID: Record<string, P30BadgeDef> = Object.fromEntries(
  P30_BADGES.map((b) => [b.id, b]),
);

function qualifies(id: string, x: BadgeCtx): boolean {
  switch (id) {
    case "first_clean":
      return x.cleanDays >= 1;
    case "streak_3":
      return x.bestStreak >= 3;
    case "streak_7":
      return x.bestStreak >= 7;
    case "streak_14":
      return x.bestStreak >= 14;
    case "streak_30":
      return x.bestStreak >= 30;
    case "perfect_5":
      return x.perfectDays >= 5;
    case "bad_day_warrior":
      return x.badClean >= 3;
    case "half_clean":
      return x.day >= 14 && x.cleanDays >= 14;
    case "documentarian":
      return x.documentWins >= 10;
    case "monk_mode":
      return x.bestMonkRun >= 7;
    case "flawless_week":
      return x.maxPerfectInWeek >= 7;
    case "finisher":
      return x.day >= 30 && x.clean;
    case "triple_threat":
      return x.earned.has("streak_7") && x.earned.has("perfect_5") && x.earned.has("bad_day_warrior");
    default:
      return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Score shapes                                                                */
/* -------------------------------------------------------------------------- */

export interface DayBreakdown {
  wins: number;
  nonNeg: number;
  perfect: number;
  streak: number;
  milestone: number;
  badge: number;
}

export interface DayScore {
  day: number;
  date: string;
  checkedIn: boolean;
  wins: number;
  nonNeg: number;
  clean: boolean;
  perfect: boolean;
  badDay: boolean;
  /** Consecutive Clean days ending here (0 if this day isn't Clean). */
  streak: number;
  points: number;
  breakdown: DayBreakdown;
}

export interface BadgeAward {
  badge: P30BadgeDef;
  day: number;
  date: string;
}

export interface UserScore {
  userId: UserId;
  days: DayScore[];
  /** Total points, badges included. */
  points: number;
  currentStreak: number;
  longestStreak: number;
  cleanDays: number;
  perfectDays: number;
  badDays: number;
  /** Days with at least one win landed. */
  activeDays: number;
  milestonesHit: number;
  /** How many times each Daily Win pillar was landed across the season. */
  winsByPillar: Record<WinPillar, number>;
  /** Challenge-week number (1..4) → this season's points earned in that week. */
  challengeWeekPoints: Record<number, number>;
  badges: BadgeAward[];
}

function emptyScore(userId: UserId): UserScore {
  return {
    userId,
    days: [],
    points: 0,
    currentStreak: 0,
    longestStreak: 0,
    cleanDays: 0,
    perfectDays: 0,
    badDays: 0,
    activeDays: 0,
    milestonesHit: 0,
    winsByPillar: { body: 0, fuel: 0, mind: 0, build: 0, document: 0 },
    challengeWeekPoints: {},
    badges: [],
  };
}

/* -------------------------------------------------------------------------- */
/* The one-pass scorer                                                         */
/* -------------------------------------------------------------------------- */

/** A stretch of challenge days, both ends included. */
export interface ScoreRange {
  from: number;
  to: number;
}

const FULL_RANGE: ScoreRange = { from: 1, to: CHALLENGE_LENGTH };

/**
 * Compute the score for one participant from their Project 30 check-ins.
 * Deterministic: a single ordered walk over the days in `range`.
 *
 * The default range is the whole challenge (the Season score). Pass one week's
 * range to score that week on its own: the streak, the multiplier and the badges
 * all start fresh on its first day, so nothing earned earlier leaks in.
 */
export function scoreUser(
  userId: UserId,
  allCheckIns: CheckIn[],
  range: ScoreRange = FULL_RANGE,
): UserScore {
  const mine = allCheckIns.filter((c) => c.userId === userId);
  if (mine.length === 0) return emptyScore(userId);

  const isSeason = range.from === FULL_RANGE.from && range.to === FULL_RANGE.to;

  const byDay = new Map<number, CheckIn>();
  for (const c of mine) if (c.day >= range.from && c.day <= range.to) byDay.set(c.day, c);

  const days: DayScore[] = [];
  const badges: BadgeAward[] = [];
  const earned = new Set<string>();
  const perfectByWeek: Record<number, number> = {};
  const challengeWeekPoints: Record<number, number> = {};

  let streak = 0;
  let bestStreak = 0;
  let monkRun = 0;
  let bestMonkRun = 0;
  let cleanDays = 0;
  let perfectDays = 0;
  let badClean = 0;
  const winsByPillar: Record<WinPillar, number> = { body: 0, fuel: 0, mind: 0, build: 0, document: 0 };
  let milestones = 0;
  let totalPoints = 0;
  let activeDays = 0;
  let badDays = 0;

  for (let day = range.from; day <= range.to; day++) {
    const date = p30Date(day);
    const c = byDay.get(day);

    if (!c) {
      streak = 0;
      monkRun = 0;
      days.push(blankDay(day, date));
      continue;
    }

    const wins = winCount(c);
    const nonNeg = nonNegCount(c);
    const clean = isClean(c);
    const perfect = isPerfect(c);
    const bad = !!c.badDay;

    streak = clean ? streak + 1 : 0;
    bestStreak = Math.max(bestStreak, streak);
    if (wins > 0) activeDays++;
    if (bad) badDays++;
    for (const p of PILLARS) if (c.wins?.[p.id]) winsByPillar[p.id]++;
    if (clean) cleanDays++;
    if (bad && clean) badClean++;
    if (perfect) {
      perfectDays++;
      const w = p30Week(day);
      perfectByWeek[w] = (perfectByWeek[w] ?? 0) + 1;
    }

    monkRun = c.nonNegotiables?.wake && c.nonNegotiables?.phone ? monkRun + 1 : 0;
    bestMonkRun = Math.max(bestMonkRun, monkRun);

    const milestonePoints = MILESTONE_DAYS.has(day) && clean ? MILESTONE_VALUE[day] : 0;
    if (milestonePoints) milestones++;

    const baseWins = wins * (bad ? 5 : 10);
    const baseNonNeg = nonNeg * 5;
    const basePerfect = perfect ? 15 : 0;
    const multiplier = clean ? streakMultiplier(streak) : 1;

    const breakdown: DayBreakdown = {
      wins: baseWins,
      nonNeg: baseNonNeg,
      perfect: basePerfect,
      streak: Math.round((baseWins + baseNonNeg + basePerfect) * (multiplier - 1)),
      milestone: milestonePoints,
      badge: 0,
    };

    const ctx: BadgeCtx = {
      day,
      clean,
      streak,
      bestStreak,
      cleanDays,
      perfectDays,
      badClean,
      documentWins: winsByPillar.document,
      bestMonkRun,
      maxPerfectInWeek: Math.max(0, ...Object.values(perfectByWeek)),
      earned,
    };
    for (const def of P30_BADGES) {
      if (earned.has(def.id)) continue;
      if (qualifies(def.id, ctx)) {
        earned.add(def.id);
        badges.push({ badge: def, day, date });
        breakdown.badge += def.points;
      }
    }

    const points =
      breakdown.wins + breakdown.nonNeg + breakdown.perfect +
      breakdown.streak + breakdown.milestone + breakdown.badge;
    totalPoints += points;

    const cw = p30Week(day);
    challengeWeekPoints[cw] = (challengeWeekPoints[cw] ?? 0) + points;

    days.push({
      day, date, checkedIn: true, wins, nonNeg, clean, perfect, badDay: bad,
      streak, points, breakdown,
    });
  }

  return {
    userId,
    days,
    points: totalPoints,
    // "Right now" only means something for the whole season.
    currentStreak: isSeason ? liveStreak(days, todayISO()) : 0,
    longestStreak: bestStreak,
    cleanDays,
    perfectDays,
    badDays,
    activeDays,
    milestonesHit: milestones,
    winsByPillar,
    challengeWeekPoints,
    badges,
  };
}

function blankDay(day: number, date: string): DayScore {
  return {
    day, date, checkedIn: false, wins: 0, nonNeg: 0, clean: false, perfect: false,
    badDay: false, streak: 0, points: 0,
    breakdown: { wins: 0, nonNeg: 0, perfect: 0, streak: 0, milestone: 0, badge: 0 },
  };
}

/**
 * The streak alive right now. Walking back from today, an unchecked day *today*
 * is simply not finished yet and doesn't break the run — but any *past* missed
 * day does. Returns the `streak` recorded at the most recent Clean day reached.
 */
function liveStreak(days: DayScore[], today: string): number {
  const todayDay = p30DayNumber(today);
  if (todayDay == null) return days[days.length - 1]?.streak ?? 0; // after Day 30, freeze last
  for (let d = Math.min(todayDay, 30); d >= 1; d--) {
    const day = days[d - 1];
    if (d === todayDay && !day.checkedIn) continue; // today still open
    if (!day.checkedIn || !day.clean) return 0;
    return day.streak;
  }
  return 0;
}

/* -------------------------------------------------------------------------- */
/* Cohort helpers                                                              */
/* -------------------------------------------------------------------------- */

/** Score every participant in the directory. Pass the users and all check-ins. */
export function scoreAllUsers(
  users: AppData["users"],
  checkIns: CheckIn[],
): Record<UserId, UserScore> {
  const out: Record<UserId, UserScore> = {};
  for (const u of users) out[u.id] = scoreUser(u.id, checkIns);
  return out;
}

/**
 * Every participant's points for one challenge week, scored on that week alone.
 * This is not a slice of the season total: the streak multiplier and the badges
 * restart on the week's first day, so each week is its own contest.
 */
export function scoreWeek(
  users: AppData["users"],
  checkIns: CheckIn[],
  week: number,
): Record<UserId, number> {
  const range = weekRange(week);
  const out: Record<UserId, number> = {};
  for (const u of users) out[u.id] = scoreUser(u.id, checkIns, range).points;
  return out;
}

export interface LeaderRow {
  userId: UserId;
  score: UserScore;
  /** Points that count for the ranking window in use. */
  scoreValue: number;
}

/**
 * Ranked leaderboard. Pass the points from `scoreWeek` to rank one week; omit
 * them to rank the whole season. Ties break on current streak, then perfect
 * days, then earliest join.
 */
export function buildLeaderboard(
  users: AppData["users"],
  scores: Record<UserId, UserScore>,
  weekly?: Record<UserId, number>,
): LeaderRow[] {
  const rows: LeaderRow[] = users.map((u) => {
    const s = scores[u.id] ?? emptyScore(u.id);
    return { userId: u.id, score: s, scoreValue: weekly ? (weekly[u.id] ?? 0) : s.points };
  });
  const joinOf = (id: UserId) => {
    const u = users.find((x) => x.id === id);
    return u ? new Date(u.joinedAt).getTime() : Number.MAX_SAFE_INTEGER;
  };
  rows.sort((a, b) => {
    if (b.scoreValue !== a.scoreValue) return b.scoreValue - a.scoreValue;
    if (b.score.currentStreak !== a.score.currentStreak) return b.score.currentStreak - a.score.currentStreak;
    if (b.score.perfectDays !== a.score.perfectDays) return b.score.perfectDays - a.score.perfectDays;
    return joinOf(a.userId) - joinOf(b.userId);
  });
  return rows;
}

/** Every badge id in the catalog, for "how many unlocked" counts. */
export const TOTAL_BADGE_COUNT = P30_BADGES.length;

/** Look up a badge definition by id (used when replaying persisted awards). */
export function badgeById(id: string): P30BadgeDef | undefined {
  return BADGE_BY_ID[id];
}
