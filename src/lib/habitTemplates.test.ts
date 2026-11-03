import { describe, expect, it } from "vitest";
import { HABIT_TEMPLATES, allActivities, habitKey, habitsFromActivities } from "./habitTemplates";

const VALID_CATEGORIES = [
  "coding", "study", "reading", "exercise", "meditation", "projects", "health", "sleep", "discipline", "other",
];

describe("habit templates", () => {
  it("offers several routines to mix from", () => {
    expect(HABIT_TEMPLATES.length).toBeGreaterThanOrEqual(4);
  });

  it("uses only categories the app and database accept", () => {
    for (const act of allActivities()) expect(VALID_CATEGORIES).toContain(act.category);
  });

  it("gives every activity a unique id within its routine and a unique name overall", () => {
    for (const t of HABIT_TEMPLATES) {
      const ids = t.activities.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    const names = allActivities().map((x) => habitKey(x.name));
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("habitsFromActivities", () => {
  let n = 0;
  const base = { userId: "u1", startDate: "2026-11-01", firstSortOrder: 3, newId: () => `h${++n}` };
  const morning = HABIT_TEMPLATES[0].activities;
  const fitness = HABIT_TEMPLATES[1].activities;

  it("combines activities from different routines into one list", () => {
    const habits = habitsFromActivities([morning[0], fitness[0]], [], base);
    expect(habits.map((h) => h.name)).toEqual([morning[0].name, fitness[0].name]);
  });

  it("starts them on the chosen date and numbers them after the existing habits", () => {
    const habits = habitsFromActivities([morning[0], fitness[0]], [], base);
    expect(habits.map((h) => h.sortOrder)).toEqual([3, 4]);
    expect(habits.every((h) => h.createdAt === "2026-11-01T00:00:00.000Z")).toBe(true);
    expect(habits.every((h) => h.userId === "u1" && h.active)).toBe(true);
  });

  it("skips habits the person already has, whatever the capitalisation", () => {
    const existing = [{ name: `  ${morning[0].name.toUpperCase()} ` }];
    const habits = habitsFromActivities([morning[0], morning[1]], existing, base);
    expect(habits.map((h) => h.name)).toEqual([morning[1].name]);
  });

  it("does not add the same activity twice in one go", () => {
    expect(habitsFromActivities([morning[0], morning[0]], [], base)).toHaveLength(1);
  });
});
