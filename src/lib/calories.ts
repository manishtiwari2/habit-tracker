/**
 * Calorie tracker: the maths and the built-in food list.
 *
 * Everything here is a pure function. The numbers are estimates: calories in
 * the food list are typical values for one common serving, and the daily target
 * comes from the Mifflin-St Jeor equation, which is accurate to roughly 10% for
 * most adults. Treat them as a guide, not medical advice.
 */

import { fromISODate, toISODate } from "./date";
import type {
  ActivityLevel,
  CalorieGoal,
  CalorieSettings,
  FoodEntry,
  MealKind,
  Sex,
  UserId,
} from "./types";

/* -------------------------------------------------------------------------- */
/* Daily target                                                                */
/* -------------------------------------------------------------------------- */

export const MEALS: { id: MealKind; label: string; emoji: string }[] = [
  { id: "breakfast", label: "Breakfast", emoji: "🍳" },
  { id: "lunch", label: "Lunch", emoji: "🍛" },
  { id: "snack", label: "Snacks", emoji: "🍎" },
  { id: "dinner", label: "Dinner", emoji: "🍲" },
];

export const ACTIVITY: Record<ActivityLevel, { label: string; hint: string; factor: number }> = {
  sedentary: { label: "Sedentary", hint: "Desk job, little exercise", factor: 1.2 },
  light: { label: "Lightly active", hint: "Exercise 1-3 days a week", factor: 1.375 },
  moderate: { label: "Moderately active", hint: "Exercise 3-5 days a week", factor: 1.55 },
  active: { label: "Very active", hint: "Hard exercise 6-7 days a week", factor: 1.725 },
  very_active: { label: "Athlete", hint: "Hard exercise twice a day", factor: 1.9 },
};

export const GOALS: Record<CalorieGoal, { label: string; hint: string; delta: number }> = {
  lose: { label: "Lose fat", hint: "About 500 kcal below maintenance", delta: -500 },
  maintain: { label: "Maintain", hint: "Eat what you burn", delta: 0 },
  gain: { label: "Gain muscle", hint: "About 300 kcal above maintenance", delta: 300 },
};

/** Never recommend eating below this, whatever the maths says. */
const FLOOR_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };

export interface CalorieTarget {
  /** Calories burned at complete rest. */
  bmr: number;
  /** Calories burned in a normal day, exercise included. */
  maintenance: number;
  /** What to eat per day to reach the goal. */
  target: number;
}

export type CalorieInputs = Pick<
  CalorieSettings,
  "sex" | "age" | "heightCm" | "weightKg" | "activity" | "goal"
>;

/** Mifflin-St Jeor basal metabolic rate, in kcal per day. */
export function bmr({ sex, age, heightCm, weightKg }: Pick<CalorieInputs, "sex" | "age" | "heightCm" | "weightKg">): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(sex === "male" ? base + 5 : base - 161);
}

export function calorieTarget(inputs: CalorieInputs): CalorieTarget {
  const rest = bmr(inputs);
  const maintenance = Math.round(rest * ACTIVITY[inputs.activity].factor);
  const wanted = maintenance + GOALS[inputs.goal].delta;
  return {
    bmr: rest,
    maintenance,
    target: Math.max(wanted, FLOOR_KCAL[inputs.sex]),
  };
}

/** Body-mass index and the plain-English band it falls in. */
export function bmi(heightCm: number, weightKg: number): { value: number; band: string } {
  const m = heightCm / 100;
  const value = Math.round((weightKg / (m * m)) * 10) / 10;
  const band = value < 18.5 ? "Underweight" : value < 25 ? "Healthy range" : value < 30 ? "Overweight" : "Obese";
  return { value, band };
}

/* -------------------------------------------------------------------------- */
/* Logging                                                                     */
/* -------------------------------------------------------------------------- */

export function entriesFor(entries: FoodEntry[], userId: UserId, date: string): FoodEntry[] {
  return entries.filter((e) => e.userId === userId && e.date === date);
}

export function dayTotal(entries: FoodEntry[], userId: UserId, date: string): number {
  return entriesFor(entries, userId, date).reduce((sum, e) => sum + e.calories, 0);
}

export function mealTotals(entries: FoodEntry[], userId: UserId, date: string): Record<MealKind, number> {
  const totals: Record<MealKind, number> = { breakfast: 0, lunch: 0, snack: 0, dinner: 0 };
  for (const e of entriesFor(entries, userId, date)) totals[e.meal] += e.calories;
  return totals;
}

/** ISO date shifted by whole days. */
export function shiftDate(iso: string, days: number): string {
  const d = fromISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Daily totals for the `n` days ending on `endDate`, oldest first. */
export function recentTotals(
  entries: FoodEntry[],
  userId: UserId,
  endDate: string,
  n: number,
): { date: string; total: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const date = shiftDate(endDate, i - (n - 1));
    return { date, total: dayTotal(entries, userId, date) };
  });
}

export type TargetStatus = "none" | "under" | "on" | "over";

/** How today compares to the target: within 10% either side counts as on target. */
export function targetStatus(total: number, target: number | undefined): TargetStatus {
  if (!target) return "none";
  if (total > target * 1.1) return "over";
  if (total >= target * 0.9) return "on";
  return "under";
}

/* -------------------------------------------------------------------------- */
/* Built-in foods                                                              */
/* -------------------------------------------------------------------------- */

export interface Food {
  id: string;
  name: string;
  /** What one serving is, in everyday words. */
  serving: string;
  kcal: number;
}

/** Typical calories for one common serving. Approximate on purpose. */
export const FOODS: Food[] = [
  { id: "roti", name: "Roti / chapati", serving: "1 medium, no ghee", kcal: 100 },
  { id: "paratha", name: "Plain paratha", serving: "1 piece", kcal: 250 },
  { id: "rice", name: "Cooked rice", serving: "1 cup (150 g)", kcal: 200 },
  { id: "dal", name: "Dal", serving: "1 katori", kcal: 150 },
  { id: "rajma", name: "Rajma / chole", serving: "1 katori", kcal: 200 },
  { id: "paneer", name: "Paneer sabzi", serving: "1 katori", kcal: 250 },
  { id: "sabzi", name: "Mixed vegetable sabzi", serving: "1 katori", kcal: 120 },
  { id: "curd", name: "Curd (dahi)", serving: "1 katori (100 g)", kcal: 60 },
  { id: "milk", name: "Milk", serving: "1 glass (250 ml)", kcal: 150 },
  { id: "idli", name: "Idli", serving: "1 piece", kcal: 40 },
  { id: "dosa", name: "Plain dosa", serving: "1 piece", kcal: 130 },
  { id: "masala-dosa", name: "Masala dosa", serving: "1 piece", kcal: 250 },
  { id: "sambar", name: "Sambar", serving: "1 katori", kcal: 90 },
  { id: "poha", name: "Poha", serving: "1 plate (150 g)", kcal: 250 },
  { id: "upma", name: "Upma", serving: "1 plate", kcal: 230 },
  { id: "oats", name: "Oats with water", serving: "1 bowl", kcal: 150 },
  { id: "egg", name: "Boiled egg", serving: "1 egg", kcal: 75 },
  { id: "omelette", name: "Omelette", serving: "2 eggs", kcal: 190 },
  { id: "banana", name: "Banana", serving: "1 medium", kcal: 105 },
  { id: "apple", name: "Apple", serving: "1 medium", kcal: 95 },
  { id: "orange", name: "Orange", serving: "1 medium", kcal: 60 },
  { id: "peanuts", name: "Peanuts", serving: "30 g", kcal: 170 },
  { id: "almonds", name: "Almonds", serving: "10 pieces", kcal: 70 },
  { id: "sprouts", name: "Sprouts salad", serving: "1 bowl", kcal: 120 },
  { id: "salad", name: "Cucumber-tomato salad", serving: "1 bowl", kcal: 40 },
  { id: "chicken-curry", name: "Chicken curry", serving: "1 katori", kcal: 250 },
  { id: "grilled-chicken", name: "Grilled chicken breast", serving: "100 g", kcal: 165 },
  { id: "fish-curry", name: "Fish curry", serving: "1 katori", kcal: 200 },
  { id: "biryani", name: "Biryani", serving: "1 plate (300 g)", kcal: 450 },
  { id: "samosa", name: "Samosa", serving: "1 piece", kcal: 260 },
  { id: "bread", name: "Bread", serving: "1 slice", kcal: 70 },
  { id: "peanut-butter", name: "Peanut butter", serving: "1 tablespoon", kcal: 95 },
  { id: "whey", name: "Whey protein", serving: "1 scoop", kcal: 120 },
  { id: "chai", name: "Chai with sugar", serving: "1 cup", kcal: 70 },
  { id: "cold-drink", name: "Cold drink", serving: "1 can (330 ml)", kcal: 140 },
  { id: "pizza", name: "Pizza", serving: "1 slice", kcal: 285 },
  { id: "burger", name: "Veg burger", serving: "1 burger", kcal: 300 },
  { id: "ghee", name: "Ghee", serving: "1 teaspoon", kcal: 45 },
  { id: "sugar", name: "Sugar", serving: "1 teaspoon", kcal: 20 },
];

/** Case-insensitive name search over the food list. An empty query returns the first few. */
export function searchFoods(query: string, limit = 8): Food[] {
  const q = query.trim().toLowerCase();
  if (!q) return FOODS.slice(0, limit);
  return FOODS.filter((f) => f.name.toLowerCase().includes(q)).slice(0, limit);
}
