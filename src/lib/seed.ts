import type { AppData, Completion, Habit, MoodLog, User, UserId } from "./types";
import { dayOfWeek, lastNDays, monthKeyOf, todayISO } from "./date";
import { makeUser } from "./utils";

/**
 * Local-demo participant directory. In hosted mode this is replaced by the
 * `profiles` table; here it gives the offline demo a believable cohort so the
 * feed, buddy and (later) leaderboard screens have something to show.
 *
 * Ids are stable slugs; `accentVar` and initials are derived by `makeUser`.
 */
export const DEMO_USERS: User[] = [
  makeUser({
    id: "manish",
    name: "Manish Tiwari",
    email: "manish@example.com",
    level: "standard",
    role: "admin",
    joinedAt: "2026-06-01T00:00:00.000Z",
  }),
  makeUser({
    id: "anuradha",
    name: "Anuradha Tiwari",
    email: "anuradha@example.com",
    level: "starter",
    role: "member",
    joinedAt: "2026-06-01T00:00:00.000Z",
  }),
  makeUser({ id: "aisha", name: "Aisha Khan", email: "aisha@example.com", level: "athlete", buddyId: "ravi", joinedAt: "2026-06-02T00:00:00.000Z" }),
  makeUser({ id: "ravi", name: "Ravi Verma", email: "ravi@example.com", level: "standard", buddyId: "aisha", joinedAt: "2026-06-03T00:00:00.000Z" }),
  makeUser({ id: "meera", name: "Meera Nair", email: "meera@example.com", level: "starter", joinedAt: "2026-06-04T00:00:00.000Z" }),
];

/** The first demo user is who the offline app opens as. */
export const DEFAULT_DEMO_USER: UserId = DEMO_USERS[0].id;

/**
 * `reliability` is not stored — it only shapes the seeded history below so the
 * app opens with a believable past instead of an empty grid.
 */
type SeedHabit = Omit<Habit, "id" | "userId" | "createdAt"> & { reliability: number };

const MANISH_HABITS: SeedHabit[] = [
  { name: "Wake up at 6AM", emoji: "⏰", description: "Out of bed before six. No snooze, no negotiation.", category: "sleep", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 0, reliability: 0.3 },
  { name: "Drink 4L Water", emoji: "💧", description: "Four litres across the day. Bottle refilled and finished.", category: "health", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 1, reliability: 0.8 },
  { name: "Stretching / Movement / Exercise", emoji: "🧘", description: "Any deliberate movement — gym, run, or a full stretch routine.", category: "exercise", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 2, reliability: 0.68 },
  { name: "Read 10 Pages Atleast", emoji: "📖", description: "Ten pages minimum, any book. Twenty days a month is the goal.", category: "reading", frequency: { kind: "custom", timesPerMonth: 20 }, targetDays: 20, active: true, sortOrder: 3, reliability: 0.6 },
  { name: "No Social Media / Scrolling", emoji: "📵", description: "Zero feed scrolling. Messaging for a purpose is fine.", category: "discipline", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 4, reliability: 0.9 },
  { name: "No Junk Food", emoji: "🥗", description: "Nothing fried, packaged, or ordered in.", category: "health", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 5, reliability: 0.78 },
  { name: "Eat All Meals on Time", emoji: "🍽️", description: "Breakfast, lunch and dinner, each within its window.", category: "health", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 6, reliability: 0.9 },
  { name: "Daily DSA Problem", emoji: "💻", description: "At least one problem solved end to end, not just read.", category: "coding", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 7, reliability: 0.58 },
  { name: "No Adult Content / Activity", emoji: "🛡️", description: "Clean day. The streak here matters more than any other.", category: "discipline", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 8, reliability: 0.72 },
  { name: "Daily English Speaking", emoji: "🗣️", description: "Speak English aloud for 15 minutes — practice or conversation.", category: "study", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 9, reliability: 0.66 },
];

const ANURADHA_HABITS: SeedHabit[] = [
  { name: "Daily Exercise & Workout", emoji: "🧘‍♀️", description: "Basic daily exercise mandatory + running or an advanced yoga session.", category: "exercise", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 0, reliability: 0.72 },
  { name: "English Speaking Practice", emoji: "🗣️", description: "Dedicated spoken English practice for 15-20 minutes daily.", category: "study", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 1, reliability: 0.68 },
  { name: "No Insta Reels & YouTube Shorts", emoji: "📵", description: "Zero short-video doom-scrolling on Instagram and YouTube.", category: "discipline", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 2, reliability: 0.65 },
  { name: "Drink 4 Water Bottles (3.5L)", emoji: "💧", description: "Stay fully hydrated by drinking 4 water bottles across the day.", category: "health", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 3, reliability: 0.8 },
  { name: "Solve 2 DSA Problems", emoji: "💻", description: "Solve at least 2 Data Structures & Algorithms problems daily.", category: "coding", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 4, reliability: 0.6 },
  { name: "Read 3–5 Pages Aloud", emoji: "📖", description: "Read 3 to 5 book pages aloud to improve speech clarity and confidence.", category: "reading", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 5, reliability: 0.75 },
  { name: "Daily Multivitamin Dose", emoji: "💊", description: "Take multivitamin syrup consistently after lunch or dinner.", category: "health", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 6, reliability: 0.88 },
  { name: "No Sugar & Junk Food", emoji: "🥗", description: "Strictly avoid processed sweets, junk food, and sugary drinks.", category: "health", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 7, reliability: 0.7 },
  { name: "Interview Prep & Core Concepts", emoji: "🎯", description: "Learn new tech concepts and practice technical interview questions.", category: "study", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 8, reliability: 0.64 },
  { name: "Eat All Meals On Time", emoji: "🍽️", description: "Have breakfast, lunch, and dinner on fixed healthy time windows.", category: "health", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 9, reliability: 0.82 },
  { name: "Semester Work & Academics", emoji: "📝", description: "Complete daily college assignments, lab reports, and semester work.", category: "study", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 10, reliability: 0.76 },
  { name: "Mood Control & Inner Calmness", emoji: "🪷", description: "Stay calm, manage anger triggers, and respond peacefully.", category: "meditation", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 11, reliability: 0.72 },
  { name: "Plan Next Day Tonight", emoji: "📋", description: "Plan tomorrow's tasks and priorities before going to bed.", category: "discipline", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 12, reliability: 0.78 },
  { name: "Daily Self-Gratitude (3 Things)", emoji: "✨", description: "Write down 3 things you feel genuinely grateful for about yourself.", category: "meditation", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 13, reliability: 0.84 },
];

/** A compact Project-30-flavoured set so demo peers are not empty. */
const PEER_HABITS: SeedHabit[] = [
  { name: "Body — 30 min exercise", emoji: "🏃", description: "Run, lift or move for at least half an hour.", category: "exercise", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 0, reliability: 0.7 },
  { name: "Fuel — no added sugar", emoji: "🥗", description: "Cut sweets, soft drinks and packaged junk.", category: "health", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 1, reliability: 0.66 },
  { name: "Mind — 10 min meditation", emoji: "🪷", description: "Guided sit plus one journal question.", category: "meditation", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 2, reliability: 0.6 },
  { name: "Build — 1 hr on one skill", emoji: "🛠️", description: "Focused practice on the skill you picked.", category: "projects", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 3, reliability: 0.62 },
  { name: "Document — nightly check-in", emoji: "📝", description: "Post your win of the day before you sleep.", category: "discipline", frequency: { kind: "daily" }, targetDays: 30, active: true, sortOrder: 4, reliability: 0.78 },
];

const HABITS_BY_USER: Record<UserId, SeedHabit[]> = {
  manish: MANISH_HABITS,
  anuradha: ANURADHA_HABITS,
  aisha: PEER_HABITS,
  ravi: PEER_HABITS,
  meera: PEER_HABITS,
};

/** Deterministic PRNG so the demo history is identical on every load. */
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildHabits(userId: UserId, defs: SeedHabit[]): Habit[] {
  return defs.map(({ reliability: _r, ...rest }, i) => ({
    ...rest,
    id: `${userId}-h${i + 1}`,
    userId,
    createdAt: "2026-06-01T00:00:00.000Z",
  }));
}

/**
 * Seeds ~11 weeks of history ending today, with a gentle upward drift so the
 * trend charts show improvement rather than noise.
 */
function buildCompletions(userId: UserId, habits: Habit[], defs: SeedHabit[]): Completion[] {
  const days = lastNDays(77);
  const out: Completion[] = [];

  habits.forEach((habit, hi) => {
    const base = defs[hi].reliability;
    const rand = mulberry32(hash(habit.id));

    days.forEach((date, di) => {
      if (habit.frequency.kind === "weekly") {
        const dow = dayOfWeek(date);
        if (!habit.frequency.daysOfWeek.includes(dow)) return;
      }
      const ramp = 0.72 + 0.38 * (di / days.length);
      const p = Math.min(0.97, base * ramp);
      if (rand() < p) out.push({ habitId: habit.id, userId, date });
    });
  });

  return out;
}

function buildMoods(userId: UserId): MoodLog[] {
  const rand = mulberry32(hash(userId + "-mood"));
  return lastNDays(30).map((date) => ({
    userId,
    date,
    mood: (Math.floor(rand() * 3) + 3) as MoodLog["mood"],
  }));
}

export function buildSeedData(): AppData {
  const users = DEMO_USERS;
  const habits: Habit[] = [];
  const completions: Completion[] = [];
  const moods: MoodLog[] = [];

  for (const u of users) {
    const defs = HABITS_BY_USER[u.id] ?? PEER_HABITS;
    const uh = buildHabits(u.id, defs);
    habits.push(...uh);
    completions.push(...buildCompletions(u.id, uh, defs));
    moods.push(...buildMoods(u.id));
  }

  return {
    users,
    habits,
    completions,
    moods,
    encouragements: [
      { id: "e0", fromUserId: "aisha", toUserId: null, kind: "cheer", message: "Day 2 done. Every single one of us is capable of this — keep showing up.", createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString() },
      { id: "e0b", fromUserId: "ravi", toUserId: null, kind: "fire", message: "Three clean days in a row and the streak bonus is unreal. Let's go.", createdAt: new Date(Date.now() - 1000 * 60 * 60 * 9).toISOString() },
      { id: "e1", fromUserId: "anuradha", toUserId: "manish", kind: "fire", message: "Seven clean days on the discipline habits. Keep the chain going.", createdAt: new Date(Date.now() - 1000 * 60 * 60 * 20).toISOString() },
      { id: "e2", fromUserId: "manish", toUserId: "anuradha", kind: "clap", message: "Your meditation streak is the most consistent thing in this app.", createdAt: new Date(Date.now() - 1000 * 60 * 60 * 44).toISOString() },
      { id: "e3", fromUserId: "ravi", toUserId: "aisha", kind: "note", message: "Athlete level and still hitting every run. Insane.", createdAt: new Date(Date.now() - 1000 * 60 * 60 * 70).toISOString() },
    ],
    photos: [],
    goals: [
      { id: "g1", userId: "manish", title: "Japan Cherry Blossom Trip 🌸", description: "Save and plan our dream 10-day trip to Tokyo and Kyoto.", category: "travel", targetDate: "2027-04-15", completed: false, targetAmount: 5000, currentAmount: 1800, unit: "$" },
      { id: "g2", userId: "anuradha", title: "Run a 10K 🏃‍♀️", description: "Train consistently and complete a weekend 10K.", category: "health", targetDate: "2026-11-30", completed: false, targetAmount: 10, currentAmount: 4, unit: "km" },
      { id: "g3", userId: "manish", title: "Read 12 Inspiring Books 📚", description: "Read and discuss 1 book every month throughout the year.", category: "learning", targetDate: "2026-12-31", completed: false, targetAmount: 12, currentAmount: 5, unit: "books" },
    ],
    challenges: [
      { id: "c1", title: "🔥 7-Day Discipline Sprint", description: "Maintain a 100% habit completion rate for 7 consecutive days.", kind: "streak_sprint", durationDays: 7, targetValue: 7, unit: "days", startDate: new Date().toISOString(), completedBy: {} },
      { id: "c2", title: "💯 100-Habit Tick Marathon", description: "Accumulate 100 total habit completion ticks this month.", kind: "completion_marathon", durationDays: 30, targetValue: 100, unit: "ticks", startDate: new Date().toISOString(), completedBy: {} },
    ],
    unlockedBadges: {},
    checkIns: [],
    commitments: {},
    baselines: [],
  };
}

/** The month the app should open on. */
export const DEFAULT_MONTH = monthKeyOf(todayISO());
