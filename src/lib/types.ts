/**
 * Domain model.
 *
 * Field names deliberately mirror the Supabase schema in `supabase/schema.sql`
 * (snake_case columns map 1:1 to these camelCase keys via `lib/repository/supabase.ts`),
 * so swapping the local adapter for the remote one changes no component code.
 *
 * Project 30 is a multi-user challenge: `UserId` is an opaque string (a Supabase
 * auth UUID in hosted mode, a stable slug in the local demo). Nothing assumes a
 * fixed pair of people any more — the user directory lives in `AppData.users`.
 */

export type UserId = string;

/** Project 30 difficulty. Level up mid-challenge is allowed; down is not. */
export type Level = "starter" | "standard" | "athlete";

/** `admin` unlocks the moderation dashboard; everyone else is a `member`. */
export type Role = "member" | "admin";

/** The five Project 30 Daily Win pillars. */
export type WinPillar = "body" | "fuel" | "mind" | "build" | "document";

/**
 * A participant's nightly Project 30 check-in for one challenge day. One row
 * per (userId, date). `level` snapshots the level the wins were attempted at,
 * and `badDay` records that the Starter minimum was used instead.
 */
export interface CheckIn {
  userId: UserId;
  /** ISO calendar day the check-in is for. */
  date: string;
  /** Challenge day number, 1..30. */
  day: number;
  level: Level;
  badDay: boolean;
  /** Completion of each of the 5 Daily Wins. */
  wins: Record<WinPillar, boolean>;
  /** Completion of each non-negotiable, keyed by its rulebook id. */
  nonNegotiables: Record<string, boolean>;
  winOfDay?: string;
  hardestMoment?: string;
  /** Mood out of 10. */
  mood?: number;
  /** Answers to the 4 journal questions, index-aligned ("" = skipped). */
  journal?: string[];
  createdAt: string;
  updatedAt: string;
}

/** "My Commitment" — the page you fill in before Day 1. */
export interface P30Commitment {
  userId: UserId;
  level: Level;
  /** The one skill being built for 30 days. */
  skill: string;
  /** The participant's 2 personal rules. */
  rules: string;
  /** The real reason they're doing this. */
  why: string;
  /** "On Day 30, I want to be able to say…" */
  day30: string;
  /** The 3 rules to carry into 2027 — filled on Day 30. */
  carry3?: string;
  updatedAt: string;
}

export type BaselinePhase = "day0" | "day30";

/**
 * Day 0 / Day 30 body measurements. Values are stored as strings so numbers,
 * times and photo URLs all fit one shape; keys are the `DAY0_FIELDS` ids.
 */
export interface Baseline {
  userId: UserId;
  phase: BaselinePhase;
  values: Record<string, string>;
  updatedAt: string;
}

/**
 * A participant. Replaces the old two-person `User` record: every field is
 * derived per person, and `accentVar` points at one of the shared `--accent-N`
 * palette buckets (see `accentVarFor`) rather than a hardcoded identity hue.
 */
export interface User {
  id: UserId;
  /** Full display name, e.g. "Manish Tiwari". */
  name: string;
  /** First name / short label used in tight UI. */
  shortName: string;
  initials: string;
  /** CSS custom property name holding this user's palette hue, e.g. "--accent-3". */
  accentVar: string;
  email: string;
  level: Level;
  role: Role;
  /** Assigned P30 accountability buddy, if any. */
  buddyId?: UserId | null;
  joinedAt: string;
  /** Profile picture: a link, or (offline demo) an inline image. */
  avatarUrl?: string;
  /** "About me": the intro other members can read. */
  bio?: string;
  /** One line on what they want out of the 30 days. */
  goal?: string;
  /** A custom mix of the 5 daily wins; a pillar left out follows `level`. */
  routine?: Routine;
}

/** Which level's version of each daily win a person has chosen to follow. */
export type Routine = Partial<Record<WinPillar, Level>>;

export type CategoryId =
  | "coding"
  | "study"
  | "reading"
  | "exercise"
  | "meditation"
  | "projects"
  | "health"
  | "sleep"
  | "discipline"
  | "other";

export interface Category {
  id: CategoryId;
  label: string;
  /** Tailwind-independent HSL triplet, used only in small doses. */
  hue: string;
}

export type Frequency =
  | { kind: "daily" }
  /** N times per week, user picks which days are counted. */
  | { kind: "weekly"; daysOfWeek: number[] }
  /** Explicit target count for the month, any days. */
  | { kind: "custom"; timesPerMonth: number };

export interface Habit {
  id: string;
  userId: UserId;
  name: string;
  emoji: string;
  description: string;
  category: CategoryId;
  frequency: Frequency;
  /** Monthly goal in checks — the sheet's "30" / "20" column. */
  targetDays: number;
  active: boolean;
  sortOrder: number;
  createdAt: string;
}

/** One completion record. `date` is an ISO calendar day, `YYYY-MM-DD`. */
export interface Completion {
  habitId: string;
  userId: UserId;
  date: string;
}

export type Mood = 1 | 2 | 3 | 4 | 5;

export interface MoodLog {
  userId: UserId;
  date: string;
  mood: Mood;
  note?: string;
}

export type ReactionKind = "cheer" | "fire" | "clap" | "heart" | "note";

export interface Encouragement {
  id: string;
  fromUserId: UserId;
  /** Direct message recipient, or `null` for a broadcast to the whole group feed. */
  toUserId: UserId | null;
  kind: ReactionKind;
  message: string;
  createdAt: string;
  /** Optional anchor: the habit or milestone being celebrated. */
  habitId?: string;
  read?: boolean;
}

export interface GalleryPhoto {
  id: string;
  userId: UserId;
  url: string;
  caption?: string;
  createdAt: string;
}

export type GoalCategory = "travel" | "health" | "learning" | "relationship" | "finance" | "lifestyle";

export interface PairGoal {
  id: string;
  /** Owner of the goal. Shared/buddy goals are a later phase. */
  userId?: UserId;
  title: string;
  description?: string;
  category: GoalCategory;
  targetDate?: string;
  completed: boolean;
  completedBy?: UserId;
  completedAt?: string;
  targetAmount?: number;
  currentAmount?: number;
  unit?: string;
}

export type ChallengeKind = "streak_sprint" | "completion_marathon" | "mindfulness" | "photo_memories";

export interface PartnerChallenge {
  id: string;
  title: string;
  description: string;
  kind: ChallengeKind;
  durationDays: number;
  targetValue: number;
  unit: string;
  startDate: string;
  /** Per-user completion, keyed by UserId. Replaces the old two-person flags. */
  completedBy?: Record<UserId, boolean>;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  iconName: string;
  category: "streak" | "completions" | "together" | "gallery" | "mindset";
  requiredValue: number;
}

/** Everything the app persists, per store snapshot. */
export interface AppData {
  /** The participant directory — every profile the current user may see. */
  users: User[];
  habits: Habit[];
  completions: Completion[];
  moods: MoodLog[];
  encouragements: Encouragement[];
  photos: GalleryPhoto[];
  goals?: PairGoal[];
  challenges?: PartnerChallenge[];
  /** Persisted badge unlocks: userId -> list of badge ids. */
  unlockedBadges?: Record<UserId, string[]>;
  /** Project 30 nightly check-ins. */
  checkIns?: CheckIn[];
  /** "My Commitment" per participant. */
  commitments?: Record<UserId, P30Commitment>;
  /** Day 0 / Day 30 baselines. */
  baselines?: Baseline[];
  /** Calorie tracker: the current user's recent food log. Private to its owner. */
  foodLogs?: FoodEntry[];
  /** Calorie tracker: height, weight and goal per participant. Private to its owner. */
  calorieSettings?: Record<UserId, CalorieSettings>;
}

/* Calorie tracker */

export type MealKind = "breakfast" | "lunch" | "snack" | "dinner";
export type Sex = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";
export type CalorieGoal = "lose" | "maintain" | "gain";

export interface FoodEntry {
  id: string;
  userId: UserId;
  /** ISO calendar day the food was eaten. */
  date: string;
  meal: MealKind;
  name: string;
  /** Total kcal for this entry (servings already multiplied in). */
  calories: number;
  createdAt: string;
}

export interface CalorieSettings {
  userId: UserId;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: CalorieGoal;
  updatedAt: string;
}

export interface HabitStats {
  habit: Habit;
  done: number;
  target: number;
  /** done / target, clamped to 1. */
  rate: number;
  currentStreak: number;
  longestStreak: number;
}

export interface MonthKey {
  year: number;
  /** 0-indexed, matching JS Date. */
  month: number;
}
