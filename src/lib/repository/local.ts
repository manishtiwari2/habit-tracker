import type { AppData, Baseline, CalorieSettings, CheckIn, Encouragement, FoodEntry, GalleryPhoto, Habit, Mood, P30Commitment, PairGoal, User, UserId } from "../types";
import { buildSeedData } from "../seed";
import type { HabitRepository } from "./index";

const KEY = "habit-os:v1"; // pre-rebrand key; renaming would orphan saved data

/**
 * localStorage-backed store. Writes are synchronous but the interface stays
 * async so swapping in Supabase needs no call-site changes.
 *
 * Every access is guarded: storage can throw in private windows, in embedded
 * viewers, and wherever the user has blocked site data. When it does, the app
 * falls back to in-memory data for the session rather than failing to render.
 */
function read(): AppData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppData;
    if (!parsed || !Array.isArray(parsed.habits)) return null;
    return {
      users: parsed.users ?? [],
      habits: parsed.habits ?? [],
      completions: parsed.completions ?? [],
      moods: parsed.moods ?? [],
      encouragements: parsed.encouragements ?? [],
      photos: parsed.photos ?? [],
      goals: parsed.goals ?? [],
      challenges: parsed.challenges ?? [],
      unlockedBadges: parsed.unlockedBadges ?? {},
      checkIns: parsed.checkIns ?? [],
      commitments: parsed.commitments ?? {},
      baselines: parsed.baselines ?? [],
      foodLogs: parsed.foodLogs ?? [],
      calorieSettings: parsed.calorieSettings ?? {},
    };
  } catch {
    return null;
  }
}

function write(data: AppData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (err) {
    console.warn("Project 30: Local storage write failed (session remains in-memory).", err);
  }
}

export function localRepository(): HabitRepository {
  let cache: AppData = read() ?? buildSeedData();
  write(cache);

  const commit = (next: AppData) => {
    cache = next;
    write(cache);
    listeners.forEach((l) => l(cache));
  };

  const listeners = new Set<(d: AppData) => void>();

  const saveUser = (user: User) => {
    const exists = cache.users.some((u) => u.id === user.id);
    commit({
      ...cache,
      users: exists
        ? cache.users.map((u) => (u.id === user.id ? user : u))
        : [...cache.users, user],
    });
  };

  return {
    name: "local",

    async load() {
      return cache;
    },

    async upsertProfile(user: User) {
      saveUser(user);
    },

    async adminUpdateUser(user: User) {
      saveUser(user);
    },

    async uploadAvatar(_userId: UserId, image: Blob) {
      // No storage offline, so keep the small picture inline with the profile.
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error ?? new Error("Could not read the picture"));
        reader.readAsDataURL(image);
      });
    },

    async toggleCompletion(userId, habitId, date, next) {
      const without = cache.completions.filter(
        (c) => !(c.habitId === habitId && c.date === date && c.userId === userId),
      );
      commit({
        ...cache,
        completions: next ? [...without, { habitId, userId, date }] : without,
      });
    },

    async setDayCompletions(userId: UserId, habitIds: string[], date: string, next: boolean) {
      const ids = new Set(habitIds);
      const without = cache.completions.filter(
        (c) => !(ids.has(c.habitId) && c.date === date && c.userId === userId),
      );
      commit({
        ...cache,
        completions: next
          ? [...without, ...habitIds.map((habitId) => ({ habitId, userId, date }))]
          : without,
      });
    },

    async upsertHabit(habit: Habit) {
      const exists = cache.habits.some((h) => h.id === habit.id);
      commit({
        ...cache,
        habits: exists
          ? cache.habits.map((h) => (h.id === habit.id ? habit : h))
          : [...cache.habits, habit],
      });
    },

    async deleteHabit(habitId: string) {
      commit({
        ...cache,
        habits: cache.habits.filter((h) => h.id !== habitId),
        completions: cache.completions.filter((c) => c.habitId !== habitId),
      });
    },

    async reorderHabits(habits: Habit[]) {
      const order = new Map(habits.map((h, i) => [h.id, i]));
      commit({
        ...cache,
        habits: cache.habits.map((h) =>
          order.has(h.id) ? { ...h, sortOrder: order.get(h.id)! } : h,
        ),
      });
    },

    async setMood(userId: UserId, date: string, mood: Mood) {
      const without = cache.moods.filter((m) => !(m.userId === userId && m.date === date));
      commit({ ...cache, moods: [...without, { userId, date, mood }] });
    },

    async addEncouragement(e: Encouragement) {
      commit({ ...cache, encouragements: [e, ...cache.encouragements] });
    },

    async deleteEncouragement(id: string) {
      commit({ ...cache, encouragements: cache.encouragements.filter((e) => e.id !== id) });
    },

    async addPhoto(photo: GalleryPhoto) {
      commit({ ...cache, photos: [photo, ...cache.photos] });
    },

    async deletePhoto(photoId: string) {
      commit({ ...cache, photos: cache.photos.filter((p) => p.id !== photoId) });
    },

    async upsertGoal(goal: PairGoal) {
      const existing = (cache.goals || []).filter((g) => g.id !== goal.id);
      commit({ ...cache, goals: [goal, ...existing] });
    },

    async deleteGoal(goalId: string) {
      commit({ ...cache, goals: (cache.goals || []).filter((g) => g.id !== goalId) });
    },

    async updateGoalProgress(goalId: string, currentAmount: number, completed?: boolean, completedBy?: UserId | "both") {
      const updated = (cache.goals || []).map((g) => {
        if (g.id !== goalId) return g;
        return {
          ...g,
          currentAmount,
          completed: completed ?? (g.targetAmount ? currentAmount >= g.targetAmount : g.completed),
          completedBy: completedBy ?? g.completedBy,
          completedAt: completed ? new Date().toISOString() : g.completedAt,
        };
      });
      commit({ ...cache, goals: updated });
    },

    async upsertCheckIn(checkIn: CheckIn) {
      const others = (cache.checkIns || []).filter(
        (c) => !(c.userId === checkIn.userId && c.date === checkIn.date),
      );
      commit({ ...cache, checkIns: [...others, checkIn] });
    },

    async upsertCommitment(commitment: P30Commitment) {
      commit({
        ...cache,
        commitments: { ...(cache.commitments || {}), [commitment.userId]: commitment },
      });
    },

    async upsertBaseline(baseline: Baseline) {
      const others = (cache.baselines || []).filter(
        (b) => !(b.userId === baseline.userId && b.phase === baseline.phase),
      );
      commit({ ...cache, baselines: [...others, baseline] });
    },

    async addFoodEntry(entry: FoodEntry) {
      commit({ ...cache, foodLogs: [...(cache.foodLogs || []), entry] });
    },

    async deleteFoodEntry(entryId: string) {
      commit({ ...cache, foodLogs: (cache.foodLogs || []).filter((e) => e.id !== entryId) });
    },

    async upsertCalorieSettings(settings: CalorieSettings) {
      commit({ ...cache, calorieSettings: { ...(cache.calorieSettings || {}), [settings.userId]: settings } });
    },

    subscribe(onChange) {
      listeners.add(onChange);
      // Keep two tabs on the same device in sync for free.
      const onStorage = (ev: StorageEvent) => {
        if (ev.key === KEY) {
          const fresh = read();
          if (fresh) {
            cache = fresh;
            onChange(fresh);
          }
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(onChange);
        window.removeEventListener("storage", onStorage);
      };
    },

    async reset() {
      commit(buildSeedData());
      return cache;
    },
  };
}
