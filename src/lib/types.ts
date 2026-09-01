/**
 * Domain model.
 *
 * Field names deliberately mirror the Supabase schema in `supabase/schema.sql`
 * (snake_case columns map 1:1 to these camelCase keys via `lib/repository/supabase.ts`),
 * so swapping the local adapter for the remote one changes no component code.
 */

export type UserId = "manish" | "anuradha";

export interface User {
  id: UserId;
  name: string;
  shortName: string;
  initials: string;
  /** CSS custom property holding this user's identity hue. */
  accentVar: string;
  email: string;
}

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
  toUserId: UserId;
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
  title: string;
  description?: string;
  category: GoalCategory;
  targetDate?: string;
  completed: boolean;
  completedBy?: UserId | "both";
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
  completedManish?: boolean;
  completedAnuradha?: boolean;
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
  habits: Habit[];
  completions: Completion[];
  moods: MoodLog[];
  encouragements: Encouragement[];
  photos: GalleryPhoto[];
  goals?: PairGoal[];
  challenges?: PartnerChallenge[];
  unlockedBadges?: Record<string, { manish?: string; anuradha?: string }>;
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
