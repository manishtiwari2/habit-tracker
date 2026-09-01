import type { AppData, Encouragement, GalleryPhoto, Habit, Mood, PairGoal, UserId } from "../types";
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

  toggleCompletion(userId: UserId, habitId: string, date: string, next: boolean): Promise<void>;
  /** Bulk set for "check all" / "reset day". */
  setDayCompletions(userId: UserId, habitIds: string[], date: string, next: boolean): Promise<void>;

  upsertHabit(habit: Habit): Promise<void>;
  deleteHabit(habitId: string): Promise<void>;
  reorderHabits(habits: Habit[]): Promise<void>;

  setMood(userId: UserId, date: string, mood: Mood): Promise<void>;
  addEncouragement(e: Encouragement): Promise<void>;

  addPhoto(photo: GalleryPhoto): Promise<void>;
  deletePhoto(photoId: string): Promise<void>;

  upsertGoal(goal: PairGoal): Promise<void>;
  deleteGoal(goalId: string): Promise<void>;
  updateGoalProgress(goalId: string, currentAmount: number, completed?: boolean, completedBy?: UserId | "both"): Promise<void>;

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
