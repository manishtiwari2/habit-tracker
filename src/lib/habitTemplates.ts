/**
 * Ready-made routines for personal habits. A person ticks activities from any
 * of them (a bit of Morning, a bit of Fitness, a bit of Study) and adds the lot
 * as one personalised routine.
 */

import type { CategoryId, Habit } from "./types";

export interface TemplateActivity {
  id: string;
  name: string;
  emoji: string;
  category: CategoryId;
  /** What counts as done. */
  description: string;
}

export interface HabitTemplate {
  id: string;
  name: string;
  emoji: string;
  blurb: string;
  activities: TemplateActivity[];
}

const a = (
  id: string,
  emoji: string,
  name: string,
  category: CategoryId,
  description: string,
): TemplateActivity => ({ id, name, emoji, category, description });

export const HABIT_TEMPLATES: HabitTemplate[] = [
  {
    id: "morning",
    name: "Morning reset",
    emoji: "☀️",
    blurb: "Start the day on your terms.",
    activities: [
      a("wake", "⏰", "Wake up before 7am", "discipline", "Out of bed before 7, no snooze."),
      a("phone-free", "📵", "No phone for 30 minutes", "discipline", "First half hour is yours, not your feed."),
      a("water", "💧", "Drink a glass of water", "health", "A full glass before tea or coffee."),
      a("stretch", "🧘", "Stretch for 10 minutes", "exercise", "Mobility or yoga, 10 minutes."),
      a("meditate", "🪷", "Meditate for 10 minutes", "meditation", "Guided or silent, 10 minutes."),
      a("plan", "🎯", "Plan the day", "discipline", "Write the top three things for today."),
    ],
  },
  {
    id: "fitness",
    name: "Fitness",
    emoji: "🏋️",
    blurb: "Move, fuel and recover.",
    activities: [
      a("workout", "🏋️", "Workout for 45 minutes", "exercise", "Gym, run or home workout, 45 minutes."),
      a("steps", "🚶", "10,000 steps", "exercise", "Reach 10,000 steps by bedtime."),
      a("run", "🏃", "Run 3 km", "exercise", "A run counts, a walk does not."),
      a("protein", "🥗", "Protein with every meal", "health", "A protein source at each main meal."),
      a("no-sugar", "🍽️", "No added sugar", "health", "No sweets, sugary drinks or added sugar."),
      a("sleep7", "🌙", "Sleep 7+ hours", "sleep", "At least seven hours of sleep."),
    ],
  },
  {
    id: "study",
    name: "Study and career",
    emoji: "💻",
    blurb: "Build the skills that get you hired.",
    activities: [
      a("dsa", "💻", "Solve 2 DSA problems", "coding", "Two problems, understood and written by you."),
      a("build", "🛠️", "Build for 1 hour", "projects", "One hour on your project."),
      a("revise", "📚", "Revise notes for 30 minutes", "study", "Go back over today's learning."),
      a("read", "📖", "Read 20 pages", "reading", "Any book, 20 pages minimum."),
      a("mock", "🧠", "Take a mock test", "study", "A timed practice paper or quiz."),
      a("speak", "🗣️", "Practise speaking for 10 minutes", "discipline", "Out loud: an answer, a pitch or a talk."),
    ],
  },
  {
    id: "mind",
    name: "Mind and wellness",
    emoji: "🧠",
    blurb: "Look after your head.",
    activities: [
      a("journal", "✍️", "Write in a journal", "discipline", "A few honest lines about the day."),
      a("gratitude", "🙏", "Note 3 things you are grateful for", "meditation", "Three small things, written down."),
      a("outside", "☀️", "Walk outside for 20 minutes", "health", "Daylight and fresh air."),
      a("family", "📞", "Call or message family", "other", "Stay in touch with someone at home."),
      a("screens-off", "📵", "Screens off one hour before bed", "sleep", "Phone away an hour before sleep."),
    ],
  },
  {
    id: "evening",
    name: "Evening wind-down",
    emoji: "🌙",
    blurb: "Close the day and set up tomorrow.",
    activities: [
      a("review", "📝", "Review the day", "discipline", "What went well, what to fix."),
      a("tomorrow", "🎯", "Prepare for tomorrow", "discipline", "Clothes, bag and the first task ready."),
      a("read-night", "📖", "Read before bed", "reading", "Ten minutes of a real book."),
      a("lights-out", "🌙", "Lights out by 11pm", "sleep", "In bed, lights off, by eleven."),
    ],
  },
];

/** A stable key for matching an activity against habits the person already has. */
export function habitKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Every activity across all templates, with the routine it came from. */
export function allActivities(): (TemplateActivity & { templateId: string })[] {
  return HABIT_TEMPLATES.flatMap((t) => t.activities.map((act) => ({ ...act, templateId: t.id })));
}

/**
 * Turns picked activities into habits. Anything the person already has (matched
 * by name) is skipped, so adding a routine twice never duplicates a habit.
 */
export function habitsFromActivities(
  picked: TemplateActivity[],
  existing: Pick<Habit, "name">[],
  options: { userId: string; startDate: string; firstSortOrder: number; newId: () => string },
): Habit[] {
  const have = new Set(existing.map((h) => habitKey(h.name)));
  const out: Habit[] = [];
  for (const act of picked) {
    const key = habitKey(act.name);
    if (have.has(key)) continue;
    have.add(key);
    out.push({
      id: options.newId(),
      userId: options.userId,
      name: act.name,
      emoji: act.emoji,
      description: act.description,
      category: act.category,
      frequency: { kind: "daily" },
      targetDays: 30,
      active: true,
      sortOrder: options.firstSortOrder + out.length,
      createdAt: `${options.startDate}T00:00:00.000Z`,
    });
  }
  return out;
}
