import type { AchievementBadge, AppData, UserId } from "./types";
import { completionSet, currentStreak } from "./stats";

export const ACHIEVEMENTS: AchievementBadge[] = [
  {
    id: "first_flame",
    title: "First Flame",
    description: "Complete your very first habit tick.",
    iconName: "Flame",
    category: "completions",
    requiredValue: 1,
  },
  {
    id: "streak_7",
    title: "7-Day Warrior",
    description: "Build an unbroken 7-day streak on any habit.",
    iconName: "Zap",
    category: "streak",
    requiredValue: 7,
  },
  {
    id: "streak_30",
    title: "Unstoppable 30",
    description: "Achieve a legendary 30-day streak.",
    iconName: "Trophy",
    category: "streak",
    requiredValue: 30,
  },
  {
    id: "century_100",
    title: "Century Club",
    description: "Accumulate 100 total habit completions.",
    iconName: "Award",
    category: "completions",
    requiredValue: 100,
  },
  {
    id: "cheerleader",
    title: "Cheerleader",
    description: "Send 5 encouragement reactions or notes to your partner.",
    iconName: "Heart",
    category: "together",
    requiredValue: 5,
  },
  {
    id: "memory_maker",
    title: "Memory Maker",
    description: "Upload 3 photos to your shared gallery.",
    iconName: "Camera",
    category: "gallery",
    requiredValue: 3,
  },
  {
    id: "zen_master",
    title: "Zen Master",
    description: "Log your daily mood for 7 days.",
    iconName: "Smile",
    category: "mindset",
    requiredValue: 7,
  },
  {
    id: "goal_crusher",
    title: "Goal Crusher",
    description: "Complete 1 pair bucket list goal together.",
    iconName: "Target",
    category: "together",
    requiredValue: 1,
  },
];

/** Evaluate which badges are unlocked for a specific user based on real-time AppData stats */
export function evaluateUserBadges(data: AppData, userId: UserId): string[] {
  const unlocked: string[] = [];

  const userHabits = data.habits.filter((h) => h.userId === userId);
  const totalTicks = data.completions.filter((c) => c.userId === userId).length;
  const set = completionSet(data.completions);
  const maxStreak = userHabits.reduce((max, h) => Math.max(max, currentStreak(h, set)), 0);

  const encouragementsSent = data.encouragements.filter((e) => e.fromUserId === userId).length;
  const photosUploaded = data.photos.filter((p) => p.userId === userId).length;
  const moodCount = data.moods.filter((m) => m.userId === userId).length;
  const goalsCompleted = (data.goals || []).filter((g) => g.completed).length;

  for (const badge of ACHIEVEMENTS) {
    let qualifies = false;
    switch (badge.id) {
      case "first_flame":
        qualifies = totalTicks >= 1;
        break;
      case "streak_7":
        qualifies = maxStreak >= 7;
        break;
      case "streak_30":
        qualifies = maxStreak >= 30;
        break;
      case "century_100":
        qualifies = totalTicks >= 100;
        break;
      case "cheerleader":
        qualifies = encouragementsSent >= 5;
        break;
      case "memory_maker":
        qualifies = photosUploaded >= 3;
        break;
      case "zen_master":
        qualifies = moodCount >= 7;
        break;
      case "goal_crusher":
        qualifies = goalsCompleted >= 1;
        break;
    }
    if (qualifies) unlocked.push(badge.id);
  }

  return unlocked;
}
