import type { AppData, Baseline, CalorieSettings, CheckIn, Encouragement, FoodEntry, GalleryPhoto, Habit, Mood, P30Commitment, PairGoal, User, UserId } from "../types";
import { localRepository } from "./local";
import { createSupabaseRepository } from "./supabase";
import { isSupabaseConfigured } from "../supabaseClient";

/**
 * The single seam between the UI and storage.
 *
 * `localRepository` is the default and needs no backend. When the two Supabase
 * env vars are present, `createSupabaseRepository()` takes over with the same
 * signature — no component imports anything storage-specific, so nothing else
 * in the app changes.
 */
export interface HabitRepository {
  readonly name: "local" | "supabase";

  load(): Promise<AppData>;

  /** Create-or-update a participant profile (display name, level, buddy…). */
  upsertProfile(user: User): Promise<void>;
  /**
   * Admin-only write of another participant's row, including `role`. The DB
   * guard (RLS + `prevent_role_escalation`) rejects it for non-admins.
   */
  adminUpdateUser(user: User): Promise<void>;
  /**
   * Stores a (already shrunk) profile picture and returns the link to show.
   * Online it goes to the `avatars` bucket; offline it becomes an inline image.
   */
  uploadAvatar(userId: UserId, image: Blob): Promise<string>;

  toggleCompletion(userId: UserId, habitId: string, date: string, next: boolean): Promise<void>;
  /** Bulk set for "check all" / "reset day". */
  setDayCompletions(userId: UserId, habitIds: string[], date: string, next: boolean): Promise<void>;

  upsertHabit(habit: Habit): Promise<void>;
  deleteHabit(habitId: string): Promise<void>;
  reorderHabits(habits: Habit[]): Promise<void>;

  setMood(userId: UserId, date: string, mood: Mood): Promise<void>;
  addEncouragement(e: Encouragement): Promise<void>;
  /** Admin-only removal of a cheer from the community feed. */
  deleteEncouragement(id: string): Promise<void>;

  addPhoto(photo: GalleryPhoto): Promise<void>;
  deletePhoto(photoId: string): Promise<void>;

  upsertGoal(goal: PairGoal): Promise<void>;
  deleteGoal(goalId: string): Promise<void>;
  updateGoalProgress(goalId: string, currentAmount: number, completed?: boolean, completedBy?: UserId): Promise<void>;

  /** Project 30 daily engine: nightly check-ins, commitment, baselines. */
  upsertCheckIn(checkIn: CheckIn): Promise<void>;
  upsertCommitment(commitment: P30Commitment): Promise<void>;
  upsertBaseline(baseline: Baseline): Promise<void>;

  /** Calorie tracker: private food log and the settings behind the daily target. */
  addFoodEntry(entry: FoodEntry): Promise<void>;
  deleteFoodEntry(entryId: string): Promise<void>;
  upsertCalorieSettings(settings: CalorieSettings): Promise<void>;

  /** Push updates from the other user. Returns an unsubscribe function. */
  subscribe?(onChange: (data: AppData) => void): () => void;

  reset(): Promise<AppData>;
}

let instance: HabitRepository | null = null;

/**
 * Resolution order: Supabase whenever both env vars are set, otherwise
 * localStorage — so the app always starts, with or without a backend.
 */
export function getRepository(): HabitRepository {
  if (!instance) {
    instance = isSupabaseConfigured() ? createSupabaseRepository() : localRepository();
  }
  return instance;
}
