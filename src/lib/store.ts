import { create } from "zustand";
import type {
  AppData,
  Encouragement,
  Habit,
  MonthKey,
  Mood,
  ReactionKind,
  UserId,
} from "./types";
import { getRepository } from "./repository";
import { DEFAULT_MONTH, USERS } from "./seed";
import { todayISO } from "./date";
import { uid } from "./utils";

const EMPTY: AppData = { habits: [], completions: [], moods: [], encouragements: [] };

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

  logMood: (date: string, mood: Mood) => Promise<void>;
  encourage: (to: UserId, kind: ReactionKind, message: string) => Promise<void>;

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

    await getRepository().toggleCompletion(currentUserId, habitId, date, !exists);
  },

  async setDay(habitIds, date, next) {
    const { data, currentUserId } = get();
    const ids = new Set(habitIds);
    const without = data.completions.filter(
      (c) => !(ids.has(c.habitId) && c.date === date && c.userId === currentUserId),
    );
    const completions = next
      ? [...without, ...habitIds.map((habitId) => ({ habitId, userId: currentUserId, date }))]
      : without;

    set({ data: { ...data, completions } });
    await getRepository().setDayCompletions(currentUserId, habitIds, date, next);
  },

  async saveHabit(habit) {
    const { data } = get();
    const exists = data.habits.some((h) => h.id === habit.id);
    set({
      data: {
        ...data,
        habits: exists
          ? data.habits.map((h) => (h.id === habit.id ? habit : h))
          : [...data.habits, habit],
      },
    });
    await getRepository().upsertHabit(habit);
  },

  async removeHabit(habitId) {
    const { data } = get();
    set({
      data: {
        ...data,
        habits: data.habits.filter((h) => h.id !== habitId),
        completions: data.completions.filter((c) => c.habitId !== habitId),
      },
    });
    await getRepository().deleteHabit(habitId);
  },

  async logMood(date, mood) {
    const { data, currentUserId } = get();
    const without = data.moods.filter((m) => !(m.userId === currentUserId && m.date === date));
    set({ data: { ...data, moods: [...without, { userId: currentUserId, date, mood }] } });
    await getRepository().setMood(currentUserId, date, mood);
  },

  async encourage(to, kind, message) {
    const { data, currentUserId } = get();
    const e: Encouragement = {
      id: uid("enc"),
      fromUserId: currentUserId,
      toUserId: to,
      kind,
      message,
      createdAt: new Date().toISOString(),
    };
    set({ data: { ...data, encouragements: [e, ...data.encouragements] } });
    await getRepository().addEncouragement(e);
  },

  async resetDemo() {
    const data = await getRepository().reset();
    set({ data });
  },
}));

/** The signed-in user object. */
export const useCurrentUser = () => USERS[useApp((s) => s.currentUserId)];

/** The other person — this app only ever has two. */
export const usePartner = () =>
  USERS[useApp((s) => (s.currentUserId === "manish" ? "anuradha" : "manish"))];

export const partnerOf = (id: UserId): UserId => (id === "manish" ? "anuradha" : "manish");
