import { describe, expect, it } from "vitest";
import type { FoodEntry } from "./types";
import {
  FOODS,
  bmi,
  bmr,
  calorieTarget,
  dayTotal,
  kcalForAmount,
  kcalPer100,
  mealTotals,
  recentTotals,
  searchFoods,
  shiftDate,
  targetStatus,
} from "./calories";

const entry = (over: Partial<FoodEntry>): FoodEntry => ({
  id: Math.random().toString(36).slice(2),
  userId: "u1",
  date: "2026-11-03",
  meal: "lunch",
  name: "Roti",
  calories: 100,
  createdAt: "2026-11-03T08:00:00Z",
  ...over,
});

describe("bmr (Mifflin-St Jeor)", () => {
  it("matches the textbook value for a 30 year old man, 80 kg, 180 cm", () => {
    // 10*80 + 6.25*180 - 5*30 + 5 = 1780
    expect(bmr({ sex: "male", age: 30, heightCm: 180, weightKg: 80 })).toBe(1780);
  });

  it("is 166 lower for a woman of the same size and age", () => {
    expect(bmr({ sex: "female", age: 30, heightCm: 180, weightKg: 80 })).toBe(1614);
  });
});

describe("calorieTarget", () => {
  const man = { sex: "male", age: 30, heightCm: 180, weightKg: 80, activity: "moderate", goal: "maintain" } as const;

  it("scales BMR by the activity factor for maintenance", () => {
    const t = calorieTarget(man);
    expect(t.bmr).toBe(1780);
    expect(t.maintenance).toBe(Math.round(1780 * 1.55));
    expect(t.target).toBe(t.maintenance);
  });

  it("subtracts 500 to lose fat and adds 300 to gain", () => {
    const base = calorieTarget(man).maintenance;
    expect(calorieTarget({ ...man, goal: "lose" }).target).toBe(base - 500);
    expect(calorieTarget({ ...man, goal: "gain" }).target).toBe(base + 300);
  });

  it("never goes below the safe floor", () => {
    const small = { sex: "female", age: 60, heightCm: 150, weightKg: 45, activity: "sedentary", goal: "lose" } as const;
    expect(calorieTarget(small).target).toBe(1200);
    expect(calorieTarget({ ...small, sex: "male" }).target).toBeGreaterThanOrEqual(1500);
  });
});

describe("bmi", () => {
  it("computes the value and band", () => {
    expect(bmi(180, 80)).toEqual({ value: 24.7, band: "Healthy range" });
    expect(bmi(170, 90).band).toBe("Obese");
    expect(bmi(175, 50).band).toBe("Underweight");
  });
});

describe("daily totals", () => {
  const log = [
    entry({ calories: 300, meal: "breakfast" }),
    entry({ calories: 500, meal: "lunch" }),
    entry({ calories: 150, meal: "lunch" }),
    entry({ calories: 999, userId: "u2" }),
    entry({ calories: 400, date: "2026-11-02" }),
  ];

  it("sums only the chosen user and day", () => {
    expect(dayTotal(log, "u1", "2026-11-03")).toBe(950);
    expect(dayTotal(log, "u1", "2026-11-02")).toBe(400);
    expect(dayTotal(log, "u1", "2026-11-01")).toBe(0);
  });

  it("splits the day by meal", () => {
    expect(mealTotals(log, "u1", "2026-11-03")).toEqual({ breakfast: 300, lunch: 650, snack: 0, dinner: 0 });
  });

  it("returns the last n days oldest first, with zeros for empty days", () => {
    const week = recentTotals(log, "u1", "2026-11-03", 3);
    expect(week).toEqual([
      { date: "2026-11-01", total: 0 },
      { date: "2026-11-02", total: 400 },
      { date: "2026-11-03", total: 950 },
    ]);
  });
});

describe("shiftDate", () => {
  it("moves across month boundaries", () => {
    expect(shiftDate("2026-11-01", -1)).toBe("2026-10-31");
    expect(shiftDate("2026-11-30", 1)).toBe("2026-12-01");
  });
});

describe("targetStatus", () => {
  it("compares the total to the target with a 10% band", () => {
    expect(targetStatus(1000, undefined)).toBe("none");
    expect(targetStatus(1000, 2000)).toBe("under");
    expect(targetStatus(1900, 2000)).toBe("on");
    expect(targetStatus(2150, 2000)).toBe("on");
    expect(targetStatus(2300, 2000)).toBe("over");
  });
});

describe("food list", () => {
  it("has well over a hundred foods", () => {
    expect(FOODS.length).toBeGreaterThan(100);
  });

  it("has unique ids and sensible numbers on every food", () => {
    const ids = FOODS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of FOODS) {
      expect(f.name.length).toBeGreaterThan(0);
      expect(f.grams).toBeGreaterThan(0);
      expect(f.kcal).toBeGreaterThanOrEqual(0);
      // Nothing is denser than pure fat (about 900 kcal per 100 g).
      expect(kcalPer100(f)).toBeLessThanOrEqual(900);
    }
  });
});

describe("kcalPer100", () => {
  it("scales a serving up to 100 g", () => {
    expect(kcalPer100({ kcal: 100, grams: 40 })).toBe(250); // a roti
    expect(kcalPer100({ kcal: 884, grams: 100 })).toBe(884);
  });
});

describe("kcalForAmount", () => {
  it("multiplies servings by calories per serving", () => {
    expect(kcalForAmount("serving", 100, 3)).toBe(300);
    expect(kcalForAmount("serving", 100, 1.5)).toBe(150);
  });

  it("works out grams from calories per 100 g", () => {
    expect(kcalForAmount("g", 265, 150)).toBe(398); // 150 g of paneer
    expect(kcalForAmount("g", 884, 10)).toBe(88); // a spoonful of oil
  });

  it("agrees across units for the same portion", () => {
    const roti = { kcal: 100, grams: 40 };
    expect(kcalForAmount("g", kcalPer100(roti), 80)).toBe(kcalForAmount("serving", roti.kcal, 2));
  });

  it("is not a number for empty, zero or negative input", () => {
    expect(kcalForAmount("g", 265, 0)).toBeNaN();
    expect(kcalForAmount("serving", 100, -1)).toBeNaN();
    expect(kcalForAmount("g", Number.NaN, 100)).toBeNaN();
    expect(kcalForAmount("serving", -5, 1)).toBeNaN();
  });
});

describe("searchFoods", () => {
  it("puts names that start with the text first", () => {
    const names = searchFoods("milk", 20).map((f) => f.name);
    expect(names[0].toLowerCase().startsWith("milk")).toBe(true);
  });

  it("finds foods case-insensitively", () => {
    expect(searchFoods("ROTI").some((f) => f.id === "roti")).toBe(true);
    expect(searchFoods("zzzz")).toEqual([]);
  });

  it("returns a starter list for an empty query", () => {
    expect(searchFoods("").length).toBeGreaterThan(0);
  });
});
