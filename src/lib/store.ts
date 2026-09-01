import { create } from "zustand";
import type {
  AppData,
  Encouragement,
  GalleryPhoto,
  Habit,
  MonthKey,
  Mood,
  PairGoal,
  ReactionKind,
  UserId,
} from "./types";
import { getRepository } from "./repository";
import { DEFAULT_MONTH, USERS } from "./seed";
import { todayISO } from "./date";
import { uid } from "./utils";

const EMPTY: AppData = { habits: [], completions: [], moods: [], encouragements: [], photos: [], goals: [], challenges: [], unlockedBadges: {} };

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

  toggle: (habitId: string, date: string) => Promise<void>;
  setDay: (habitIds: string[], date: string, next: boolean) => Promise<void>;

  saveHabit: (habit: Habit) => Promise<void>;
  removeHabit: (habitId: string) => Promise<void>;
  reorderHabits: (habits: Habit[]) => Promise<void>;

  logMood: (date: string, mood: Mood) => Promise<void>;
  encourage: (to: UserId, kind: ReactionKind, message: string) => Promise<void>;

  addPhoto: (url: string, caption?: string) => Promise<void>;
  deletePhoto: (photoId: string) => Promise<void>;

  saveGoal: (goal: PairGoal) => Promise<void>;
  removeGoal: (goalId: string) => Promise<void>;
  updateGoalProgress: (goalId: string, currentAmount: number) => Promise<void>;
  toggleGoalCompleted: (goalId: string) => Promise<void>;

  resetDemo: () => Promise<void>;
}

export const useApp = create<AppState>((set, get) => ({
  data: EMPTY,
  ready: false,
  currentUserId: "manish",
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
    if (to === currentUserId) return;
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
    const { data } = get();
    const previous = data;
    const existing = (data.goals || []).filter((g) => g.id !== goal.id);
    set({ data: { ...data, goals: [goal, ...existing] } });
    try {
      await getRepository().upsertGoal(goal);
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

  async resetDemo() {
    try {
      const data = await getRepository().reset();
      set({ data });
    } catch (err) {
      console.error("Failed to reset demo data", err);
    }
  },
}));

/** The signed-in user object. */
export const useCurrentUser = () => USERS[useApp((s) => s.currentUserId)];

/** The other person — this app only ever has two. */
export const usePartner = () =>
  USERS[useApp((s) => (s.currentUserId === "manish" ? "anuradha" : "manish"))];

export const partnerOf = (id: UserId): UserId => (id === "manish" ? "anuradha" : "manish");
