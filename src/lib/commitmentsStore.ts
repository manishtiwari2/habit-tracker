import { create } from "zustand";
import type {
  CommitmentCategory,
  CommitmentLog,
  CommitmentStatus,
  DailyReflection,
  PersonalCommitment,
  ReflectionAnswers,
} from "./typesCommitments";
import { todayISO } from "./date";
import { uid } from "./utils";

/**
 * Private commitments stay on the device, so they are namespaced per
 * participant — one blob shared by everyone who signs in on the same browser
 * would leak very personal notes between cohort members.
 */
const keyFor = (userId: string) => `habit-os:private-commitments:${userId}`;

export const CATEGORY_INFO: Record<
  CommitmentCategory,
  { label: string; description: string; emoji: string; colorHue: string }
> = {
  boundaries: {
    label: "Respecting Physical Boundaries",
    description: "Commitments related to respecting her comfort, personal space, and consent at all times.",
    emoji: "🛡️",
    colorHue: "262", // Purple
  },
  emotional: {
    label: "Emotional Control",
    description: "Managing anger, pausing before reacting, and maintaining emotional maturity.",
    emoji: "🪷",
    colorHue: "200", // Cyan / Blue
  },
  routine: {
    label: "Routine & Self-Discipline",
    description: "Following planned routines, eliminating excuses, and maintaining personal accountability.",
    emoji: "🎯",
    colorHue: "38", // Amber
  },
  growth: {
    label: "Relationship & Personal Growth",
    description: "Active listening, respecting decisions, communicating calmly, and building deep trust.",
    emoji: "🌱",
    colorHue: "142", // Emerald Green
  },
};

const SEED_COMMITMENTS: PersonalCommitment[] = [
  {
    id: "pc_boundaries_1",
    userId: "manish",
    name: "Respect Physical Boundaries & Consent",
    description:
      "Do not initiate physical contact when she is uncomfortable or does not want it. Respect personal boundaries at all times.",
    category: "boundaries",
    active: true,
    createdAt: "2026-06-01T00:00:00.000Z",
  },
  {
    id: "pc_boundaries_2",
    userId: "manish",
    name: "Mindfulness & Touch Awareness",
    description:
      "Be mindful of physical gestures (touching leg, waist/hip, hands). Ensure comfort before posing closely or touching, and immediately respect verbal or non-verbal discomfort.",
    category: "boundaries",
    active: true,
    createdAt: "2026-06-01T00:00:00.000Z",
  },
  {
    id: "pc_emotional_1",
    userId: "manish",
    name: "Pause & Anger Control",
    description:
      "Do not overreact aggressively. Pause before responding when angry, and avoid hurtful words, shouting, or extreme reactions.",
    category: "emotional",
    active: true,
    createdAt: "2026-06-01T00:00:00.000Z",
  },
  {
    id: "pc_emotional_2",
    userId: "manish",
    name: "Cool Down & Trigger Reflection",
    description:
      "Take time to calm down before continuing an argument. Reflect honestly on what triggered the emotional reaction.",
    category: "emotional",
    active: true,
    createdAt: "2026-06-01T00:00:00.000Z",
  },
  {
    id: "pc_routine_1",
    userId: "manish",
    name: "Follow Planned Daily Routine",
    description:
      "Follow my planned daily routine and complete important responsibilities consistently without impulsive deviations.",
    category: "routine",
    active: true,
    createdAt: "2026-06-01T00:00:00.000Z",
  },
  {
    id: "pc_routine_2",
    userId: "manish",
    name: "Zero Excuses & Consistency",
    description:
      "Maintain consistency instead of acting impulsively. Avoid making excuses for repeatedly breaking personal commitments.",
    category: "routine",
    active: true,
    createdAt: "2026-06-01T00:00:00.000Z",
  },
  {
    id: "pc_growth_1",
    userId: "manish",
    name: "Active Listening & Respecting Decisions",
    description:
      "Listen carefully instead of immediately reacting. Respect her opinions, decisions, and communicate with calm emotional maturity.",
    category: "growth",
    active: true,
    createdAt: "2026-06-01T00:00:00.000Z",
  },
  {
    id: "pc_growth_2",
    userId: "manish",
    name: "Build Trust Through Consistent Action",
    description:
      "Be reliable and consistent. Focus on building safety, security, and trust through concrete actions rather than promises.",
    category: "growth",
    active: true,
    createdAt: "2026-06-01T00:00:00.000Z",
  },
];

interface PersistedState {
  commitments: PersonalCommitment[];
  logs: CommitmentLog[];
  reflections: DailyReflection[];
}

/** Only Manish's set ships with starter commitments; everyone else starts clean. */
function seedFor(userId: string): PersonalCommitment[] {
  return userId === "manish" ? SEED_COMMITMENTS : [];
}

function loadState(userId: string): PersistedState {
  try {
    const raw = localStorage.getItem(keyFor(userId));
    if (!raw) {
      return { commitments: seedFor(userId), logs: [], reflections: [] };
    }
    const parsed = JSON.parse(raw);
    return {
      commitments: Array.isArray(parsed.commitments) ? parsed.commitments : seedFor(userId),
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      reflections: Array.isArray(parsed.reflections) ? parsed.reflections : [],
    };
  } catch {
    return { commitments: seedFor(userId), logs: [], reflections: [] };
  }
}

function saveState(userId: string, state: PersistedState) {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(state));
  } catch (err) {
    console.warn("Failed to persist private commitments to local storage:", err);
  }
}

interface CommitmentsState {
  /** Participant whose private blob is loaded; null until `bindUser` runs. */
  ownerId: string | null;
  commitments: PersonalCommitment[];
  logs: CommitmentLog[];
  reflections: DailyReflection[];

  /** Point the store at one participant's private blob. */
  bindUser: (userId: string) => void;

  // Actions
  logStatus: (
    commitmentId: string,
    date: string,
    status: CommitmentStatus,
    note?: string,
    failureReason?: string,
    improvementAction?: string
  ) => void;
  removeLog: (commitmentId: string, date: string) => void;
  saveCommitment: (commitment: Partial<PersonalCommitment> & { name: string; category: CommitmentCategory }) => void;
  toggleActive: (id: string) => void;
  deleteCommitment: (id: string) => void;
  saveReflection: (date: string, answers: ReflectionAnswers) => void;
  getLogForDate: (commitmentId: string, date: string) => CommitmentLog | undefined;
  getReflectionForDate: (date: string) => DailyReflection | undefined;
}

export const useCommitments = create<CommitmentsState>((set, get) => {
  const syncState = (nextCommitments: PersonalCommitment[], nextLogs: CommitmentLog[], nextReflections: DailyReflection[]) => {
    const ownerId = get().ownerId;
    if (!ownerId) return; // nothing is readable or writable before a participant binds
    saveState(ownerId, { commitments: nextCommitments, logs: nextLogs, reflections: nextReflections });
    set({ commitments: nextCommitments, logs: nextLogs, reflections: nextReflections });
  };

  return {
    ownerId: null,
    commitments: [],
    logs: [],
    reflections: [],

    bindUser(userId) {
      if (get().ownerId === userId) return;
      set({ ownerId: userId, ...loadState(userId) });
    },

    logStatus(commitmentId, date, status, note, failureReason, improvementAction) {
      const { commitments, logs, reflections } = get();
      const existingIdx = logs.findIndex((l) => l.commitmentId === commitmentId && l.date === date);

      const newLog: CommitmentLog = {
        id: existingIdx >= 0 ? logs[existingIdx].id : uid("pclog"),
        commitmentId,
        date,
        status,
        note,
        failureReason,
        improvementAction,
        createdAt: new Date().toISOString(),
      };

      let updatedLogs: CommitmentLog[];
      if (existingIdx >= 0) {
        updatedLogs = [...logs];
        updatedLogs[existingIdx] = newLog;
      } else {
        updatedLogs = [newLog, ...logs];
      }

      syncState(commitments, updatedLogs, reflections);
    },

    removeLog(commitmentId, date) {
      const { commitments, logs, reflections } = get();
      const updatedLogs = logs.filter((l) => !(l.commitmentId === commitmentId && l.date === date));
      syncState(commitments, updatedLogs, reflections);
    },

    saveCommitment(item) {
      const { commitments, logs, reflections, ownerId } = get();
      if (!ownerId) return;
      let updated: PersonalCommitment[];

      if (item.id) {
        updated = commitments.map((c) =>
          c.id === item.id
            ? {
                ...c,
                name: item.name,
                description: item.description ?? c.description,
                category: item.category,
                active: item.active ?? c.active,
              }
            : c
        );
      } else {
        const newCommitment: PersonalCommitment = {
          id: uid("pc"),
          userId: ownerId,
          name: item.name,
          description: item.description ?? "",
          category: item.category,
          active: true,
          createdAt: new Date().toISOString(),
        };
        updated = [newCommitment, ...commitments];
      }

      syncState(updated, logs, reflections);
    },

    toggleActive(id) {
      const { commitments, logs, reflections } = get();
      const updated = commitments.map((c) => (c.id === id ? { ...c, active: !c.active } : c));
      syncState(updated, logs, reflections);
    },

    deleteCommitment(id) {
      const { commitments, logs, reflections } = get();
      const updatedCommitments = commitments.filter((c) => c.id !== id);
      const updatedLogs = logs.filter((l) => l.commitmentId !== id);
      syncState(updatedCommitments, updatedLogs, reflections);
    },

    saveReflection(date, answers) {
      const { commitments, logs, reflections } = get();
      const existingIdx = reflections.findIndex((r) => r.date === date);

      const newRef: DailyReflection = {
        id: existingIdx >= 0 ? reflections[existingIdx].id : uid("pcref"),
        date,
        answers,
        createdAt: new Date().toISOString(),
      };

      let updatedReflections: DailyReflection[];
      if (existingIdx >= 0) {
        updatedReflections = [...reflections];
        updatedReflections[existingIdx] = newRef;
      } else {
        updatedReflections = [newRef, ...reflections];
      }

      syncState(commitments, logs, updatedReflections);
    },

    getLogForDate(commitmentId, date) {
      return get().logs.find((l) => l.commitmentId === commitmentId && l.date === date);
    },

    getReflectionForDate(date) {
      return get().reflections.find((r) => r.date === date);
    },
  };
});

/** Helper analytics functions */

export function calculateCommitmentStreak(commitmentId: string, logs: CommitmentLog[], referenceDate: string = todayISO()): number {
  const cLogs = logs
    .filter((l) => l.commitmentId === commitmentId)
    .sort((a, b) => (a.date > b.date ? -1 : 1));

  if (cLogs.length === 0) return 0;

  const logMap = new Map<string, CommitmentStatus>();
  cLogs.forEach((l) => logMap.set(l.date, l.status));

  let streak = 0;
  const cur = new Date(referenceDate);

  // Check today or yesterday as start
  let checkStr = cur.toISOString().split("T")[0];
  if (!logMap.has(checkStr)) {
    cur.setDate(cur.getDate() - 1);
    checkStr = cur.toISOString().split("T")[0];
  }

  while (logMap.has(checkStr)) {
    const status = logMap.get(checkStr);
    if (status === "followed" || status === "partial") {
      streak++;
      cur.setDate(cur.getDate() - 1);
      checkStr = cur.toISOString().split("T")[0];
    } else {
      break;
    }
  }

  return streak;
}

export function calculateWeeklyConsistency(commitmentId: string, logs: CommitmentLog[], referenceDate: string = todayISO()): number {
  const end = new Date(referenceDate);
  let totalDays = 7;
  let positiveDays = 0;

  for (let i = 0; i < 7; i++) {
    const d = new Date(end);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    const log = logs.find((l) => l.commitmentId === commitmentId && l.date === dateStr);
    if (log && (log.status === "followed" || log.status === "partial")) {
      positiveDays += log.status === "followed" ? 1 : 0.5;
    }
  }

  return Math.round((positiveDays / totalDays) * 100);
}
