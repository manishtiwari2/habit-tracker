/**
 * Project 30 rulebook, encoded.
 *
 * Everything here is pure data + date maths derived from the official rulebook
 * (1–30 Nov 2026). No React, no storage — the UI and the points engine both
 * read from this single source of truth so the challenge structure can never
 * drift between screens.
 */

import { fromISODate, toISODate } from "./date";
import type { CheckIn, Level, WinPillar } from "./types";

/* -------------------------------------------------------------------------- */
/* Challenge window                                                            */
/* -------------------------------------------------------------------------- */

/** First day of the challenge (Day 1). */
export const P30_START = "2026-11-01";
/** Last day of the challenge (Day 30). */
export const P30_END = "2026-11-30";
/** Late joiners may start any day up to here and still finish before 2027. */
export const P30_LATE_JOIN_END = "2026-12-01";
export const CHALLENGE_LENGTH = 30;

function dayDiff(fromISO: string, toIso: string): number {
  const a = fromISODate(fromISO).getTime();
  const b = fromISODate(toIso).getTime();
  return Math.round((b - a) / 86_400_000);
}

/**
 * The challenge day number for an ISO date: 1..30 inside the window, `null`
 * before Day 1 or after Day 30. Day 0 (baseline) is the day before P30_START.
 */
export function p30DayNumber(iso: string): number | null {
  const diff = dayDiff(P30_START, iso);
  if (diff < 0 || diff >= CHALLENGE_LENGTH) return null;
  return diff + 1;
}

/** The ISO date of a given challenge day (1..30). */
export function p30Date(day: number): string {
  const d = fromISODate(P30_START);
  d.setDate(d.getDate() + (day - 1));
  return toISODate(d);
}

/** Which of the four weeks (1..4) a challenge day falls in. */
export function p30Week(day: number): number {
  return Math.min(4, Math.floor((day - 1) / 7) + 1);
}

/* -------------------------------------------------------------------------- */
/* Levels & the 5 Daily Wins                                                   */
/* -------------------------------------------------------------------------- */

export const PILLARS: { id: WinPillar; label: string; emoji: string }[] = [
  { id: "body", label: "Body", emoji: "💪" },
  { id: "fuel", label: "Fuel", emoji: "🥗" },
  { id: "mind", label: "Mind", emoji: "🧘" },
  { id: "build", label: "Build", emoji: "🛠️" },
  { id: "document", label: "Document", emoji: "📣" },
];

/** Levels in ascending order. You may level up mid-challenge, never down. */
export const LEVEL_ORDER: Level[] = ["starter", "standard", "athlete"];

export interface LevelDef {
  id: Level;
  label: string;
  blurb: string;
  /** The Daily Win definition for each pillar at this level. */
  wins: Record<WinPillar, string>;
}

export const LEVELS: Record<Level, LevelDef> = {
  starter: {
    id: "starter",
    label: "Starter",
    blurb: "The floor. Do this on your worst day and it still counts.",
    wins: {
      body: "30 min exercise — running counts, walking doesn't.",
      fuel: "No added sugar.",
      mind: "5 min guided meditation + 1 journal question.",
      build: "30 min on one skill.",
      document: "Group check-in.",
    },
  },
  standard: {
    id: "standard",
    label: "Standard",
    blurb: "The default. A real, sustainable standard for 30 days.",
    wins: {
      body: "Workout 5×/week + 20 min exercise on the other days.",
      fuel: "No added sugar + no junk food.",
      mind: "10 min guided meditation + all 4 journal questions.",
      build: "1 hour on one skill.",
      document: "Group check-in + a daily story.",
    },
  },
  athlete: {
    id: "athlete",
    label: "Athlete",
    blurb: "The ceiling. Only pick this if you can hold it for 30 days.",
    wins: {
      body: "3 km run daily + one training session daily. Sunday: run only.",
      fuel: "No added sugar + no junk food.",
      mind: "10 min guided meditation + all 4 journal questions.",
      build: "1–2 hours on one skill.",
      document: "Group check-in + a daily public post or reel.",
    },
  },
};

/** Whether moving from `from` to `to` is allowed (up or sideways, never down). */
export function canChangeLevel(from: Level, to: Level): boolean {
  return LEVEL_ORDER.indexOf(to) >= LEVEL_ORDER.indexOf(from);
}

/* -------------------------------------------------------------------------- */
/* Non-negotiables (every level)                                               */
/* -------------------------------------------------------------------------- */

export interface NonNegotiable {
  id: string;
  label: string;
  hint: string;
}

export const NON_NEGOTIABLES: NonNegotiable[] = [
  { id: "wake", label: "Wake up before 7am", hint: "Win the morning, win the day." },
  { id: "sleep", label: "Sleep 7+ hours", hint: "An early start needs an early night. Recovery is part of the plan." },
  { id: "phone", label: "No phone for the first 30 minutes", hint: "Your morning belongs to you, not your feed." },
  { id: "checkin", label: "Check in every night", hint: "Honest check-ins only. A bad day is fine. Hiding isn't." },
  { id: "never-twice", label: "Never miss twice", hint: "One missed day is an accident. Two is a new habit. No restarting — just get back on." },
];

/**
 * Bad-day minimum: sick, travelling or exhausted, do the Starter version of
 * each win and it still counts. A small day beats a zero day.
 */
export const BAD_DAY_MINIMUM =
  "Sick, travelling, exhausted? Do the Starter version of each win and it still counts. A small day beats a zero day.";

/* -------------------------------------------------------------------------- */
/* Mind — the 4 journal questions                                              */
/* -------------------------------------------------------------------------- */

export const JOURNAL_QUESTIONS: string[] = [
  "What's one specific thing I'm grateful for right now?",
  "What one thing would make today a win?",
  "What am I avoiding, and what's the smallest step toward it?",
  "What did I do today that the person I want to become would do?",
];

/* -------------------------------------------------------------------------- */
/* Fuel — cut / keep / craving swaps                                           */
/* -------------------------------------------------------------------------- */

export const FUEL_CUT: string[] = [
  "Added sugar, sweets, desserts",
  "Ice cream, milkshakes",
  "Soft drinks, packaged juices",
  "Burgers, pizza, pasta",
  "Fried snacks, packaged junk",
];

export const FUEL_KEEP: string[] = [
  "Fruit, every day",
  "Rice, roti, oats, dal",
  "Eggs, paneer, chicken, curd",
  "Home food, mostly",
  "Healthy outside food: bowls, Subway",
];

export const CRAVING_SWAPS: { instead: string; swap: string }[] = [
  { instead: "Dessert after dinner", swap: "Fruit + curd" },
  { instead: "Evening chips", swap: "Roasted chana or makhana" },
  { instead: "Cold drink", swap: "Nimbu pani, no sugar" },
  { instead: "Late-night hunger", swap: "Warm milk or a boiled egg" },
];

/* -------------------------------------------------------------------------- */
/* Day 0 baseline                                                              */
/* -------------------------------------------------------------------------- */

export interface Day0Field {
  id: string;
  label: string;
  unit?: string;
  /** Free-text/photo field rather than a number. */
  kind?: "number" | "text" | "photo";
}

export const DAY0_FIELDS: Day0Field[] = [
  { id: "photos", label: "Photos (front, side, back)", kind: "photo" },
  { id: "weight", label: "Weight", unit: "kg", kind: "number" },
  { id: "waist", label: "Waist", unit: "cm", kind: "number" },
  { id: "run1km", label: "1 km run time", unit: "min", kind: "number" },
  { id: "pushups", label: "Max push-ups", kind: "number" },
  { id: "plank", label: "Plank hold", unit: "sec", kind: "number" },
  { id: "screen", label: "Avg daily screen time", unit: "hrs", kind: "number" },
  { id: "mood", label: "Mood (out of 10)", kind: "number" },
];

/* -------------------------------------------------------------------------- */
/* My Commitment (fill in before Day 1)                                        */
/* -------------------------------------------------------------------------- */

export interface CommitmentField {
  id: string;
  label: string;
  hint?: string;
  multiline?: boolean;
}

export const COMMITMENT_FIELDS: CommitmentField[] = [
  { id: "skill", label: "The skill I'm building", hint: "One skill, 30 days." },
  { id: "rules", label: "My 2 personal rules", multiline: true },
  { id: "why", label: "Why I'm doing this (the real reason)", multiline: true },
  { id: "day30", label: "On Day 30, I want to be able to say…", multiline: true },
];

/* -------------------------------------------------------------------------- */
/* Personal-plan prompts (copy into ChatGPT / Claude)                          */
/* -------------------------------------------------------------------------- */

export const PLAN_PROMPTS: { id: string; title: string; body: string }[] = [
  {
    id: "training",
    title: "Training plan",
    body: `I'm doing Project 30, a 30-day challenge. Build me a 30-day training plan using progressive overload.
My details: age __, height __, weight __, gender __, experience (beginner/intermediate/advanced) __, goal (muscle / fat loss / running / hybrid-Hyrox) __, days I can train per week __, time per session __, equipment (gym / home / none) __, injuries __.
Give me: a weekly schedule, exact exercises or runs with sets, reps or distances, how to progress each week, one recovery day per week, and a Day 1 and Day 30 fitness test. Keep it safe for my level.`,
  },
  {
    id: "diet",
    title: "Diet plan",
    body: `I'm doing Project 30: no added sugar and no junk food for 30 days. Build me a simple daily eating plan.
My details: age __, height __, weight __, activity level __, goal (fat loss / lean gain / maintain) __, veg or non-veg __, foods I have at home __, budget __, allergies __.
Give me: daily calorie and protein targets (no extreme deficits), 3 meals + 1–2 snacks using Indian home food, a grocery list, and healthy options for eating out. Fruit is allowed.`,
  },
  {
    id: "skill",
    title: "Skill plan",
    body: `I'm doing Project 30 and I want to build one skill in 30 days: __. I can give it __ minutes a day. My current level: __. Break it into a 30-day plan with one small, specific task per day, a mini goal each week, and something I can show on Day 30.`,
  },
];

/* -------------------------------------------------------------------------- */
/* The 4-week arc                                                              */
/* -------------------------------------------------------------------------- */

export const WEEK_ARC: { week: number; title: string; text: string }[] = [
  { week: 1, title: "Show up", text: "The excitement carries you. Get through Day 7 — the day most people quit." },
  { week: 2, title: "Hold on", text: "The novelty fades. This is where the challenge really starts." },
  { week: 3, title: "Push", text: "It starts feeling normal. Raise your standard a little." },
  { week: 4, title: "Finish", text: "Finish strong. Prove it to yourself." },
];

/* -------------------------------------------------------------------------- */
/* Milestones & group calls                                                    */
/* -------------------------------------------------------------------------- */

export interface Milestone {
  day: number;
  title: string;
  prompt: string;
}

export const MILESTONES: Milestone[] = [
  { day: 7, title: "Beat Day 7", prompt: "The day most people quit. Post a photo and one line: “Still here.”" },
  { day: 14, title: "Halfway", prompt: "Look back at your Day 0. Share one thing that's already changed." },
  { day: 21, title: "Habit zone", prompt: "Three weeks in. Which rule feels automatic now?" },
  { day: 30, title: "Carry 3", prompt: "Post your final streak + the 3 rules you're keeping for 2027. Write a short note to your Day 0 self." },
];

/** Group calls are every 3 days at 8pm, plus the finale. */
export const CALL_DAYS: number[] = [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 30];

/** The milestone for a given day, if it is one. */
export function milestoneFor(day: number): Milestone | null {
  return MILESTONES.find((m) => m.day === day) ?? null;
}

/* -------------------------------------------------------------------------- */
/* Check-in factories                                                          */
/* -------------------------------------------------------------------------- */

/** An all-false win map. */
export function emptyWins(): Record<WinPillar, boolean> {
  return { body: false, fuel: false, mind: false, build: false, document: false };
}

/** An all-false non-negotiable map, keyed by the rulebook ids. */
export function emptyNonNegotiables(): Record<string, boolean> {
  return Object.fromEntries(NON_NEGOTIABLES.map((n) => [n.id, false]));
}

/**
 * A blank check-in for a challenge day, ready to be filled in. `day` is the
 * 1..30 challenge day; `date` is the ISO day it belongs to.
 */
export function makeCheckIn(userId: string, date: string, day: number, level: Level): CheckIn {
  const now = new Date().toISOString();
  return {
    userId,
    date,
    day,
    level,
    badDay: false,
    wins: emptyWins(),
    nonNegotiables: emptyNonNegotiables(),
    journal: JOURNAL_QUESTIONS.map(() => ""),
    createdAt: now,
    updatedAt: now,
  };
}

/** How many of the 5 Daily Wins a check-in actually landed. */
export function winsCount(c: CheckIn): number {
  return PILLARS.reduce((n, p) => n + (c.wins[p.id] ? 1 : 0), 0);
}

/** A "clean day" is all 5 wins plus the check-in non-negotiable ticked. */
export function isPerfectDay(c: CheckIn): boolean {
  return winsCount(c) === PILLARS.length;
}
