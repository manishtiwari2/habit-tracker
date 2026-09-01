import type { Category, CategoryId } from "./types";

/**
 * One hue per category. These are used at low saturation for chips and at full
 * strength only inside a completed cell, so the grid never turns into confetti.
 */
export const CATEGORIES: Category[] = [
  { id: "coding", label: "Coding / DSA", hue: "252 72% 60%" },
  { id: "study", label: "Study", hue: "212 78% 54%" },
  { id: "reading", label: "Reading", hue: "38 88% 50%" },
  { id: "exercise", label: "Exercise", hue: "172 62% 40%" },
  { id: "meditation", label: "Meditation", hue: "276 52% 58%" },
  { id: "projects", label: "Personal Projects", hue: "292 62% 56%" },
  { id: "health", label: "Health", hue: "158 58% 42%" },
  { id: "sleep", label: "Sleep", hue: "228 60% 58%" },
  { id: "discipline", label: "Discipline", hue: "348 70% 56%" },
  { id: "other", label: "Other", hue: "220 8% 48%" },
];

export const CATEGORY_MAP: Record<CategoryId, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
) as Record<CategoryId, Category>;

export function categoryHue(id: CategoryId): string {
  return (CATEGORY_MAP[id] ?? CATEGORY_MAP.other).hue;
}

export function categoryLabel(id: CategoryId): string {
  return (CATEGORY_MAP[id] ?? CATEGORY_MAP.other).label;
}
