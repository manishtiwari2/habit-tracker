import { useMemo } from "react";
import { create } from "zustand";
import type {
  AppData,
  Baseline,
  BaselinePhase,
  CalorieSettings,
  CheckIn,
  FoodEntry,
  Encouragement,
  GalleryPhoto,
  Habit,
  Level,
  MonthKey,
  Mood,
  P30Commitment,
  PairGoal,
  ReactionKind,
  Routine,
  User,
  UserId,
} from "./types";
import { getRepository } from "./repository";
import { DEFAULT_DEMO_USER, DEFAULT_MONTH } from "./seed";
import { todayISO } from "./date";
import { initialsFor, makeUser, shortNameFrom, uid } from "./utils";
import { canChangeLevel } from "./p30";
import { scoreAllUsers, scoreUser, scoreWeek, type UserScore } from "./scoring";

const EMPTY: AppData = {
  users: [],
  habits: [],
  completions: [],
  moods: [],
  encouragements: [],
  photos: [],
  goals: [],
  challenges: [],
  unlockedBadges: {},
  checkIns: [],
  commitments: {},
  baselines: [],
  foodLogs: [],
  calorieSettings: {},
};

/** Stand-in so a missing profile never crashes the UI. Cached per id for a stable reference. */
const placeholderCache = new Map<UserId, User>();
function placeholder(id: UserId): User {
  let cached = placeholderCache.get(id);
  if (!cached) {
    cached = makeUser({ id, name: "Participant", email: "" });
    placeholderCache.set(id, cached);
  }
  return cached;
}

interface AppState {
  data: AppData;
  ready: boolean;
  currentUserId: UserId;
  month: MonthKey;
  /** The day the tracker/dashboard is focused on — the sheet's "Day Focus". */
  focusDate: string;

  init: () => Promise<void>;
  setUser: (id: UserId) => void;
  setMonth: (key: MonthKey) => void;
  setFocusDate: (iso: string) => void;

  /** Persist a change to the current user's own profile (display name, level…). */
  /** Resolves true when the change was saved, false when it was rolled back. */
  updateProfile: (patch: Partial<User>) => Promise<boolean>;
  /** Name, "About me" and goal. Returns false if it could not be saved. */
  saveProfileDetails: (details: { name: string; bio: string; goal: string }) => Promise<boolean>;
  /** Uploads a (pre-shrunk) picture, or removes it with null. Throws a readable message on failure. */
  changeAvatar: (image: Blob | null) => Promise<void>;
  /** Saves the custom mix of daily wins; an empty routine goes back to following the level. */
  saveRoutine: (routine: Routine) => Promise<boolean>;
  /** Admin-only: change another participant's name, level, role or buddy. */
  adminSetUser: (targetId: UserId, patch: Partial<User>) => Promise<void>;

  toggle: (habitId: string, date: string) => Promise<void>;
  setDay: (habitIds: string[], date: string, next: boolean) => Promise<void>;

  saveHabit: (habit: Habit) => Promise<void>;
  removeHabit: (habitId: string) => Promise<void>;
  reorderHabits: (habits: Habit[]) => Promise<void>;

  logMood: (date: string, mood: Mood) => Promise<void>;
  /** Post encouragement. `to = null` broadcasts to the shared group feed. */
  encourage: (to: UserId | null, kind: ReactionKind, message: string) => Promise<void>;
  /** Pick (or clear) the current participant's accountability buddy. */
  setBuddy: (buddyId: UserId | null) => Promise<void>;
  /** Admin-only: take down a post from the community feed. */
  removeCheer: (id: string) => Promise<void>;

  addPhoto: (url: string, caption?: string) => Promise<void>;
  deletePhoto: (photoId: string) => Promise<void>;

  saveGoal: (goal: PairGoal) => Promise<void>;
  removeGoal: (goalId: string) => Promise<void>;
  updateGoalProgress: (goalId: string, currentAmount: number) => Promise<void>;
  toggleGoalCompleted: (goalId: string) => Promise<void>;

  /** Project 30 daily engine. */
  saveCheckIn: (checkIn: CheckIn) => Promise<void>;
  saveCommitment: (commitment: P30Commitment) => Promise<void>;
  saveBaseline: (baseline: Baseline) => Promise<void>;
  /** Calorie tracker (private to the current user). */
  addFood: (entry: Omit<FoodEntry, "id" | "userId" | "createdAt">) => Promise<void>;
  removeFood: (entryId: string) => Promise<void>;
  saveCalorieSettings: (settings: Omit<CalorieSettings, "userId" | "updatedAt">) => Promise<void>;
  /** Change level (up or sideways, never down) on the profile + commitment. */
  setLevel: (level: Level) => Promise<void>;

  resetDemo: () => Promise<void>;
}

export const useApp = create<AppState>((set, get) => ({
  data: EMPTY,
  ready: false,
  currentUserId: DEFAULT_DEMO_USER,
  month: DEFAULT_MONTH,
  focusDate: todayISO(),

  async init() {
    const repo = getRepository();
    const data = await repo.load();
    set({ data, ready: true });

    repo.subscribe?.((fresh) => set({ data: fresh }));
  },

  setUser: (id) => set({ currentUserId: id }),
  setMonth: (month) => set({ month }),
  setFocusDate: (focusDate) => set({ focusDate }),

  async updateProfile(patch) {
    const { data, currentUserId } = get();
    const previous = data;
    const existing = data.users.find((u) => u.id === currentUserId);
    if (!existing) return false;
    const updated: User = { ...existing, ...patch, id: currentUserId };
    set({
      data: { ...data, users: data.users.map((u) => (u.id === currentUserId ? updated : u)) },
    });
    try {
      await getRepository().upsertProfile(updated);
      return true;
    } catch (err) {
      console.error("Failed to update profile, rolling back", err);
      set({ data: previous });
      return false;
    }
  },

  async saveProfileDetails({ name, bio, goal }) {
    const cleanName = name.trim().slice(0, 60);
    if (!cleanName) return false;
    return get().updateProfile({
      name: cleanName,
      shortName: shortNameFrom(cleanName),
      initials: initialsFor(cleanName),
      bio: bio.trim().slice(0, 300),
      goal: goal.trim().slice(0, 120),
    });
  },

  async changeAvatar(image) {
    if (!image) {
      // An empty string clears it, and still counts as "set" for the repository.
      if (!(await get().updateProfile({ avatarUrl: "" }))) throw new Error("We could not remove the picture.");
      return;
    }
    const url = await getRepository().uploadAvatar(get().currentUserId, image);
    if (!(await get().updateProfile({ avatarUrl: url }))) throw new Error("We could not save the picture.");
  },

  async saveRoutine(routine) {
    return get().updateProfile({ routine });
  },

  async adminSetUser(targetId, patch) {
    const { data } = get();
    const existing = data.users.find((u) => u.id === targetId);
    if (!existing) return;
    const previous = data;
    const updated: User = { ...existing, ...patch, id: targetId };
    set({
      data: { ...data, users: data.users.map((u) => (u.id === targetId ? updated : u)) },
    });
    try {
      await getRepository().adminUpdateUser(updated);
    } catch (err) {
      console.error("Failed to update participant, rolling back", err);
      set({ data: previous });
      throw err;
    }
  },

  async toggle(habitId, date) {
    const { data, currentUserId } = get();
    const previous = data;
    const key = `${habitId}|${date}`;
    const exists = data.completions.some(
      (c) => `${c.habitId}|${c.date}` === key && c.userId === currentUserId,
    );

    // Optimistic: the tick must feel instant, the write catches up.
    const completions = exists
      ? data.completions.filter(
          (c) => !(c.habitId === habitId && c.date === date && c.userId === currentUserId),
        )
      : [...data.completions, { habitId, userId: currentUserId, date }];
    set({ data: { ...data, completions } });

    try {
      await getRepository().toggleCompletion(currentUserId, habitId, date, !exists);
    } catch (err) {
      console.error("Failed to toggle completion, rolling back", err);
      set({ data: previous });
    }
  },

  async setDay(habitIds, date, next) {
    const { data, currentUserId } = get();
    const previous = data;
    const ids = new Set(habitIds);
    const without = data.completions.filter(
      (c) => !(ids.has(c.habitId) && c.date === date && c.userId === currentUserId),
    );
    const completions = next
      ? [...without, ...habitIds.map((habitId) => ({ habitId, userId: currentUserId, date }))]
      : without;

    set({ data: { ...data, completions } });
    try {
      await getRepository().setDayCompletions(currentUserId, habitIds, date, next);
    } catch (err) {
      console.error("Failed to set day completions, rolling back", err);
      set({ data: previous });
    }
  },

  async saveHabit(habit) {
    const { data } = get();
    const previous = data;
    const exists = data.habits.some((h) => h.id === habit.id);
    set({
      data: {
        ...data,
        habits: exists
          ? data.habits.map((h) => (h.id === habit.id ? habit : h))
          : [...data.habits, habit],
      },
    });
    try {
      await getRepository().upsertHabit(habit);
    } catch (err) {
      console.error("Failed to save habit, rolling back", err);
      set({ data: previous });
    }
  },

  async removeHabit(habitId) {
    const { data } = get();
    const previous = data;
    set({
      data: {
        ...data,
        habits: data.habits.filter((h) => h.id !== habitId),
        completions: data.completions.filter((c) => c.habitId !== habitId),
      },
    });
    try {
      await getRepository().deleteHabit(habitId);
    } catch (err) {
      console.error("Failed to remove habit, rolling back", err);
      set({ data: previous });
    }
  },

  async reorderHabits(habits) {
    const { data } = get();
    const previous = data;
    const orderMap = new Map(habits.map((h, i) => [h.id, i]));
    const updated = data.habits.map((h) =>
      orderMap.has(h.id) ? { ...h, sortOrder: orderMap.get(h.id)! } : h,
    );
    set({ data: { ...data, habits: updated } });
    try {
      await getRepository().reorderHabits(habits);
    } catch (err) {
      console.error("Failed to reorder habits, rolling back", err);
      set({ data: previous });
    }
  },

  async logMood(date, mood) {
    const { data, currentUserId } = get();
    const previous = data;
    const without = data.moods.filter((m) => !(m.userId === currentUserId && m.date === date));
    set({ data: { ...data, moods: [...without, { userId: currentUserId, date, mood }] } });
    try {
      await getRepository().setMood(currentUserId, date, mood);
    } catch (err) {
      console.error("Failed to log mood, rolling back", err);
      set({ data: previous });
    }
  },

  async encourage(to, kind, message) {
    const { data, currentUserId } = get();
    if (to === currentUserId) return; // never DM yourself
    const previous = data;
    const e: Encouragement = {
      id: uid("enc"),
      fromUserId: currentUserId,
      toUserId: to,
      kind,
      message,
      createdAt: new Date().toISOString(),
      read: false,
    };
    set({ data: { ...data, encouragements: [e, ...data.encouragements] } });
    try {
      await getRepository().addEncouragement(e);
    } catch (err) {
      console.error("Failed to send encouragement, rolling back", err);
      set({ data: previous });
    }
  },

  async setBuddy(buddyId) {
    await get().updateProfile({ buddyId });
  },

  async removeCheer(id) {
    const { data } = get();
    const previous = data;
    set({ data: { ...data, encouragements: data.encouragements.filter((e) => e.id !== id) } });
    try {
      await getRepository().deleteEncouragement(id);
    } catch (err) {
      console.error("Failed to remove post, rolling back", err);
      set({ data: previous });
      throw err;
    }
  },

  async addPhoto(url, caption) {
    const { data, currentUserId } = get();
    const previous = data;
    const photo: GalleryPhoto = {
      id: uid("img"),
      userId: currentUserId,
      url,
      caption,
      createdAt: new Date().toISOString(),
    };
    set({ data: { ...data, photos: [photo, ...(data.photos || [])] } });
    try {
      await getRepository().addPhoto(photo);
    } catch (err) {
      console.error("Failed to add photo, rolling back", err);
      set({ data: previous });
    }
  },

  async deletePhoto(photoId) {
    const { data } = get();
    const previous = data;
    set({ data: { ...data, photos: (data.photos || []).filter((p) => p.id !== photoId) } });
    try {
      await getRepository().deletePhoto(photoId);
    } catch (err) {
      console.error("Failed to delete photo, rolling back", err);
      set({ data: previous });
    }
  },

  async saveGoal(goal) {
    const { data, currentUserId } = get();
    const previous = data;
    const withOwner: PairGoal = { ...goal, userId: goal.userId ?? currentUserId };
    const existing = (data.goals || []).filter((g) => g.id !== withOwner.id);
    set({ data: { ...data, goals: [withOwner, ...existing] } });
    try {
      await getRepository().upsertGoal(withOwner);
    } catch (err) {
      console.error("Failed to save goal, rolling back", err);
      set({ data: previous });
    }
  },

  async removeGoal(goalId) {
    const { data } = get();
    const previous = data;
    set({ data: { ...data, goals: (data.goals || []).filter((g) => g.id !== goalId) } });
    try {
      await getRepository().deleteGoal(goalId);
    } catch (err) {
      console.error("Failed to delete goal, rolling back", err);
      set({ data: previous });
    }
  },

  async updateGoalProgress(goalId, currentAmount) {
    const { data, currentUserId } = get();
    const previous = data;
    const goal = (data.goals || []).find((g) => g.id === goalId);
    if (!goal) return;

    const completed = goal.targetAmount ? currentAmount >= goal.targetAmount : goal.completed;
    const updatedGoals = (data.goals || []).map((g) => {
      if (g.id !== goalId) return g;
      return {
        ...g,
        currentAmount,
        completed,
        completedBy: completed ? currentUserId : g.completedBy,
        completedAt: completed ? new Date().toISOString() : g.completedAt,
      };
    });

    set({ data: { ...data, goals: updatedGoals } });
    try {
      await getRepository().updateGoalProgress(goalId, currentAmount, completed, completed ? currentUserId : undefined);
    } catch (err) {
      console.error("Failed to update goal progress, rolling back", err);
      set({ data: previous });
    }
  },

  async toggleGoalCompleted(goalId) {
    const { data, currentUserId } = get();
    const previous = data;
    const goal = (data.goals || []).find((g) => g.id === goalId);
    if (!goal) return;

    const nextCompleted = !goal.completed;
    const updatedGoals = (data.goals || []).map((g) => {
      if (g.id !== goalId) return g;
      return {
        ...g,
        completed: nextCompleted,
        completedBy: nextCompleted ? currentUserId : undefined,
        completedAt: nextCompleted ? new Date().toISOString() : undefined,
      };
    });

    set({ data: { ...data, goals: updatedGoals } });
    try {
      await getRepository().updateGoalProgress(goalId, goal.currentAmount ?? 0, nextCompleted, nextCompleted ? currentUserId : undefined);
    } catch (err) {
      console.error("Failed to toggle goal, rolling back", err);
      set({ data: previous });
    }
  },

  async saveCheckIn(checkIn) {
    const { data } = get();
    const previous = data;
    const stamped: CheckIn = { ...checkIn, updatedAt: new Date().toISOString() };
    const others = (data.checkIns || []).filter(
      (c) => !(c.userId === stamped.userId && c.date === stamped.date),
    );
    set({ data: { ...data, checkIns: [...others, stamped] } });
    try {
      await getRepository().upsertCheckIn(stamped);
    } catch (err) {
      console.error("Failed to save check-in, rolling back", err);
      set({ data: previous });
    }
  },

  async saveCommitment(commitment) {
    const { data } = get();
    const previous = data;
    const stamped: P30Commitment = { ...commitment, updatedAt: new Date().toISOString() };
    set({
      data: {
        ...data,
        commitments: { ...(data.commitments || {}), [stamped.userId]: stamped },
      },
    });
    try {
      await getRepository().upsertCommitment(stamped);
    } catch (err) {
      console.error("Failed to save commitment, rolling back", err);
      set({ data: previous });
    }
  },

  async saveBaseline(baseline) {
    const { data } = get();
    const previous = data;
    const stamped: Baseline = { ...baseline, updatedAt: new Date().toISOString() };
    const others = (data.baselines || []).filter(
      (b) => !(b.userId === stamped.userId && b.phase === stamped.phase),
    );
    set({ data: { ...data, baselines: [...others, stamped] } });
    try {
      await getRepository().upsertBaseline(stamped);
    } catch (err) {
      console.error("Failed to save baseline, rolling back", err);
      set({ data: previous });
    }
  },

  async addFood(fields) {
    const { data, currentUserId } = get();
    const previous = data;
    const entry: FoodEntry = {
      ...fields,
      id: uid(),
      userId: currentUserId,
      name: fields.name.trim().slice(0, 80),
      calories: Math.max(0, Math.min(5000, Math.round(fields.calories))),
      createdAt: new Date().toISOString(),
    };
    set({ data: { ...data, foodLogs: [...(data.foodLogs || []), entry] } });
    try {
      await getRepository().addFoodEntry(entry);
    } catch (err) {
      console.error("Failed to save food entry, rolling back", err);
      set({ data: previous });
    }
  },

  async removeFood(entryId) {
    const { data } = get();
    const previous = data;
    set({ data: { ...data, foodLogs: (data.foodLogs || []).filter((e) => e.id !== entryId) } });
    try {
      await getRepository().deleteFoodEntry(entryId);
    } catch (err) {
      console.error("Failed to delete food entry, rolling back", err);
      set({ data: previous });
    }
  },

  async saveCalorieSettings(fields) {
    const { data, currentUserId } = get();
    const previous = data;
    const settings: CalorieSettings = {
      ...fields,
      userId: currentUserId,
      updatedAt: new Date().toISOString(),
    };
    set({ data: { ...data, calorieSettings: { ...(data.calorieSettings || {}), [currentUserId]: settings } } });
    try {
      await getRepository().upsertCalorieSettings(settings);
    } catch (err) {
      console.error("Failed to save calorie settings, rolling back", err);
      set({ data: previous });
    }
  },

  async setLevel(level) {
    const { data, currentUserId } = get();
    // Never downgrade mid-challenge.
    const me = data.users.find((u) => u.id === currentUserId);
    if (me && !canChangeLevel(me.level, level)) return;
    await get().updateProfile({ level });
    const existing = data.commitments?.[currentUserId];
    if (existing) {
      await get().saveCommitment({ ...existing, level });
    }
  },

  async resetDemo() {
    try {
      const data = await getRepository().reset();
      set({ data });
    } catch (err) {
      console.error("Failed to reset demo data", err);
    }
  },
}));

/** The signed-in participant's profile. */
export const useCurrentProfile = (): User => {
  const found = useApp((s) => s.data.users.find((u) => u.id === s.currentUserId));
  const currentUserId = useApp((s) => s.currentUserId);
  return found ?? placeholder(currentUserId);
};

/** Look up any participant by id; falls back to a neutral placeholder. */
export const useProfile = (id: UserId): User =>
  useApp((s) => s.data.users.find((u) => u.id === id)) ?? placeholder(id);

/** The whole visible participant directory. */
export const useAllProfiles = (): User[] => useApp((s) => s.data.users);

/** True when the signed-in participant may open the admin surface. */
export const useIsAdmin = (): boolean =>
  useApp((s) => s.data.users.find((u) => u.id === s.currentUserId)?.role === "admin");

/** The current user's assigned buddy, or null (buddy system is a later phase). */
export const useBuddy = (): User | null =>
  useApp((s) => {
    const me = s.data.users.find((u) => u.id === s.currentUserId);
    if (!me?.buddyId) return null;
    return s.data.users.find((u) => u.id === me.buddyId) ?? null;
  });

/** All of the current user's Project 30 check-ins. */
export const useMyCheckIns = (): CheckIn[] => {
  const checkIns = useApp((s) => s.data.checkIns);
  const currentUserId = useApp((s) => s.currentUserId);
  return useMemo(
    () => (checkIns || []).filter((c) => c.userId === currentUserId),
    [checkIns, currentUserId],
  );
};

/** The current user's check-in for a specific ISO day, if any. */
export const useMyCheckIn = (date: string): CheckIn | undefined =>
  useApp((s) =>
    (s.data.checkIns || []).find(
      (c) => c.userId === s.currentUserId && c.date === date,
    ),
  );

/** The current user's "My Commitment", if they've filled it in. */
export const useMyCommitment = (): P30Commitment | undefined =>
  useApp((s) => s.data.commitments?.[s.currentUserId]);

/** The current user's Day 0 or Day 30 baseline. */
export const useMyBaseline = (phase: BaselinePhase): Baseline | undefined =>
  useApp((s) =>
    (s.data.baselines || []).find(
      (b) => b.userId === s.currentUserId && b.phase === phase,
    ),
  );

/** The current user's food log (recent days). */
export const useMyFoodLog = (): FoodEntry[] => {
  const foodLogs = useApp((s) => s.data.foodLogs);
  const currentUserId = useApp((s) => s.currentUserId);
  return useMemo(() => (foodLogs || []).filter((e) => e.userId === currentUserId), [foodLogs, currentUserId]);
};

/** The current user's height, weight and goal, if they have set them. */
export const useMyCalorieSettings = (): CalorieSettings | undefined =>
  useApp((s) => s.data.calorieSettings?.[s.currentUserId]);

/* -------------------------------------------------------------------------- */
/* Derived scoring (points · streaks · badges) — recomputed from check-ins     */
/* -------------------------------------------------------------------------- */

/** The current participant's full Project 30 score. */
export const useMyScore = (): UserScore => {
  const checkIns = useApp((s) => s.data.checkIns);
  const currentUserId = useApp((s) => s.currentUserId);
  return useMemo(() => scoreUser(currentUserId, checkIns || []), [checkIns, currentUserId]);
};

/** Every participant's score, keyed by id — the source for the leaderboards. */
export const useCohortScores = (): Record<UserId, UserScore> => {
  const checkIns = useApp((s) => s.data.checkIns);
  const users = useApp((s) => s.data.users);
  return useMemo(() => scoreAllUsers(users, checkIns || []), [checkIns, users]);
};

/** Every participant's points for one challenge week, scored on that week alone. */
export const useCohortWeekScores = (week: number): Record<UserId, number> => {
  const checkIns = useApp((s) => s.data.checkIns);
  const users = useApp((s) => s.data.users);
  return useMemo(() => scoreWeek(users, checkIns || [], week), [checkIns, users, week]);
};
