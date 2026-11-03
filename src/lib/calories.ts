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
  /** How much that serving weighs, in grams (millilitres for drinks). */
  grams: number;
  /** Calories in one serving. */
  kcal: number;
}

/** An everyday dish: calories for one common serving, with the serving's weight. */
const dish = (id: string, name: string, serving: string, grams: number, kcal: number): Food => ({
  id,
  name,
  serving,
  grams,
  kcal,
});

/** A raw or basic ingredient, listed per 100 g so any weight can be worked out. */
const ingredient = (id: string, name: string, per100: number): Food => dish(id, name, "100 g", 100, per100);

/**
 * Typical values, deliberately approximate. Dishes vary a lot from kitchen to
 * kitchen, so treat them as a guide and weigh or read the label when it matters.
 */
export const FOODS: Food[] = [
  // Everyday dishes
  dish("roti", "Roti / chapati", "1 medium, no ghee", 40, 100),
  dish("paratha", "Plain paratha", "1 piece", 80, 250),
  dish("aloo-paratha", "Aloo paratha", "1 piece", 120, 300),
  dish("poori", "Poori", "1 piece", 30, 100),
  dish("rice", "Cooked rice", "1 cup", 150, 200),
  dish("khichdi", "Khichdi", "1 bowl", 200, 250),
  dish("dal", "Dal", "1 katori", 150, 150),
  dish("rajma", "Rajma / chole", "1 katori", 150, 200),
  dish("paneer", "Paneer sabzi", "1 katori", 150, 250),
  dish("sabzi", "Mixed vegetable sabzi", "1 katori", 150, 120),
  dish("curd", "Curd (dahi)", "1 katori", 100, 60),
  dish("idli", "Idli", "1 piece", 30, 40),
  dish("dosa", "Plain dosa", "1 piece", 80, 130),
  dish("masala-dosa", "Masala dosa", "1 piece", 150, 250),
  dish("sambar", "Sambar", "1 katori", 150, 90),
  dish("dhokla", "Dhokla", "2 pieces", 60, 120),
  dish("poha", "Poha", "1 plate", 150, 250),
  dish("upma", "Upma", "1 plate", 150, 230),
  dish("oats", "Oats with water", "1 bowl", 200, 150),
  dish("egg", "Boiled egg", "1 egg", 50, 75),
  dish("omelette", "Omelette", "2 eggs", 110, 190),
  dish("sprouts", "Sprouts salad", "1 bowl", 100, 120),
  dish("salad", "Cucumber-tomato salad", "1 bowl", 150, 40),
  dish("chicken-curry", "Chicken curry", "1 katori", 150, 250),
  dish("grilled-chicken", "Grilled chicken breast", "100 g", 100, 165),
  dish("fish-curry", "Fish curry", "1 katori", 150, 200),
  dish("biryani", "Biryani", "1 plate", 300, 450),
  dish("samosa", "Samosa", "1 piece", 80, 260),
  dish("maggi", "Instant noodles", "1 pack", 70, 310),
  dish("fries", "French fries", "1 medium", 117, 365),
  dish("pizza", "Pizza", "1 slice", 110, 285),
  dish("burger", "Veg burger", "1 burger", 150, 300),
  dish("bread", "Bread", "1 slice", 28, 70),
  dish("peanut-butter", "Peanut butter", "1 tablespoon", 16, 95),
  dish("whey", "Whey protein", "1 scoop", 30, 120),
  dish("protein-bar", "Protein bar", "1 bar", 60, 220),
  dish("gulab-jamun", "Gulab jamun", "1 piece", 40, 150),
  dish("rasgulla", "Rasgulla", "1 piece", 40, 110),
  // Drinks (grams are millilitres)
  dish("milk", "Milk", "1 glass", 250, 150),
  dish("chai", "Chai with sugar", "1 cup", 150, 70),
  dish("coffee", "Coffee with milk and sugar", "1 cup", 150, 60),
  dish("chaas", "Buttermilk (chaas)", "1 glass", 250, 40),
  dish("lassi", "Sweet lassi", "1 glass", 250, 200),
  dish("coconut-water", "Coconut water", "1 glass", 250, 45),
  dish("juice", "Fruit juice", "1 glass", 250, 110),
  dish("cold-drink", "Cold drink", "1 can", 330, 140),
  // Single pieces and spoonfuls
  dish("banana", "Banana", "1 medium", 120, 105),
  dish("apple", "Apple", "1 medium", 180, 95),
  dish("orange", "Orange", "1 medium", 130, 60),
  dish("peanuts", "Peanuts", "30 g", 30, 170),
  dish("almonds", "Almonds", "10 pieces", 12, 70),
  dish("ghee", "Ghee", "1 teaspoon", 5, 45),
  dish("sugar", "Sugar", "1 teaspoon", 5, 20),
  // Grains, flours and pulses (dry weight unless it says cooked)
  ingredient("atta", "Wheat flour (atta), raw", 340),
  ingredient("rice-raw", "White rice, raw", 360),
  ingredient("rice-brown-cooked", "Brown rice, cooked", 112),
  ingredient("poha-raw", "Poha, raw", 350),
  ingredient("suji", "Semolina (suji), raw", 360),
  ingredient("besan", "Besan (gram flour)", 387),
  ingredient("oats-dry", "Oats, dry", 389),
  ingredient("vermicelli", "Vermicelli, raw", 350),
  ingredient("quinoa", "Quinoa, cooked", 120),
  ingredient("toor-dal", "Toor dal, raw", 335),
  ingredient("moong-dal", "Moong dal, raw", 348),
  ingredient("masoor-dal", "Masoor dal, raw", 343),
  ingredient("chickpeas", "Chickpeas, boiled", 164),
  ingredient("rajma-boiled", "Rajma, boiled", 127),
  ingredient("soya-chunks", "Soya chunks, dry", 345),
  ingredient("tofu", "Tofu", 76),
  // Dairy, eggs, meat and fish
  ingredient("paneer-raw", "Paneer", 265),
  ingredient("milk-toned", "Milk, toned", 58),
  ingredient("milk-full", "Milk, full cream", 67),
  ingredient("curd-full", "Curd, full fat", 61),
  ingredient("butter", "Butter", 717),
  ingredient("cheese", "Cheese, processed", 330),
  ingredient("egg-whole", "Egg, whole", 143),
  ingredient("egg-white", "Egg white", 52),
  ingredient("chicken-breast", "Chicken breast, cooked", 165),
  ingredient("chicken-thigh", "Chicken thigh, cooked", 209),
  ingredient("mutton", "Mutton, cooked", 250),
  ingredient("fish-rohu", "Fish (rohu), cooked", 120),
  ingredient("prawns", "Prawns, cooked", 99),
  // Vegetables
  ingredient("potato", "Potato", 77),
  ingredient("sweet-potato", "Sweet potato", 86),
  ingredient("onion", "Onion", 40),
  ingredient("tomato", "Tomato", 18),
  ingredient("spinach", "Spinach", 23),
  ingredient("cauliflower", "Cauliflower", 25),
  ingredient("cabbage", "Cabbage", 25),
  ingredient("carrot", "Carrot", 41),
  ingredient("peas", "Green peas", 81),
  ingredient("capsicum", "Capsicum", 20),
  ingredient("brinjal", "Brinjal", 25),
  ingredient("cucumber", "Cucumber", 15),
  ingredient("bhindi", "Ladyfinger (bhindi)", 33),
  ingredient("beetroot", "Beetroot", 43),
  ingredient("mushroom", "Mushroom", 22),
  // Fruit by weight
  ingredient("mango", "Mango", 60),
  ingredient("papaya", "Papaya", 43),
  ingredient("grapes", "Grapes", 69),
  ingredient("watermelon", "Watermelon", 30),
  ingredient("pomegranate", "Pomegranate", 83),
  ingredient("pineapple", "Pineapple", 50),
  ingredient("guava", "Guava", 68),
  ingredient("strawberries", "Strawberries", 32),
  ingredient("avocado", "Avocado", 160),
  ingredient("coconut", "Coconut, fresh", 354),
  ingredient("dates", "Dates", 277),
  ingredient("raisins", "Raisins", 299),
  // Nuts, seeds, fats and sweets
  ingredient("cashews", "Cashews", 553),
  ingredient("walnuts", "Walnuts", 654),
  ingredient("pistachios", "Pistachios", 562),
  ingredient("chia", "Chia seeds", 486),
  ingredient("flax", "Flax seeds", 534),
  ingredient("oil", "Cooking oil", 884),
  ingredient("jaggery", "Jaggery", 383),
  ingredient("honey", "Honey", 304),
  ingredient("dark-chocolate", "Dark chocolate", 546),
  ingredient("biscuits", "Biscuits", 450),
  ingredient("chips", "Potato chips", 536),
  ingredient("ice-cream", "Ice cream", 207),
];

/** Calories in 100 g (or 100 ml) of a food, worked out from its serving. */
export function kcalPer100(food: Pick<Food, "kcal" | "grams">): number {
  return Math.round((food.kcal / food.grams) * 100);
}

export type Unit = "serving" | "g";

/**
 * Calories for an amount of food.
 * - unit "serving": `kcalPerUnit` is calories per serving, `amount` is how many servings.
 * - unit "g": `kcalPerUnit` is calories per 100 g, `amount` is grams.
 * Returns NaN for anything that is not a usable number.
 */
export function kcalForAmount(unit: Unit, kcalPerUnit: number, amount: number): number {
  if (!Number.isFinite(kcalPerUnit) || !Number.isFinite(amount) || kcalPerUnit < 0 || amount <= 0) return NaN;
  return Math.round(unit === "serving" ? kcalPerUnit * amount : (kcalPerUnit * amount) / 100);
}

/** Case-insensitive name search. Names that start with the text come first. */
export function searchFoods(query: string, limit = 8): Food[] {
  const q = query.trim().toLowerCase();
  if (!q) return FOODS.slice(0, limit);
  const hits = FOODS.filter((f) => f.name.toLowerCase().includes(q));
  hits.sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)));
  return hits.slice(0, limit);
}
