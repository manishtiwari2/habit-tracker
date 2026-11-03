import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2, Utensils } from "lucide-react";
import type { ActivityLevel, CalorieGoal, MealKind, Sex } from "@/lib/types";
import { useApp, useMyCalorieSettings, useMyFoodLog } from "@/lib/store";
import {
  ACTIVITY,
  GOALS,
  MEALS,
  bmi,
  calorieTarget,
  dayTotal,
  entriesFor,
  kcalForAmount,
  kcalPer100,
  mealTotals,
  recentTotals,
  searchFoods,
  shiftDate,
  targetStatus,
  type Food,
  type Unit,
} from "@/lib/calories";
import { longDate, todayISO } from "@/lib/date";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/field";
import { cn } from "@/lib/utils";

const SELECT_CLASS =
  "h-10 w-full rounded-xl border border-border bg-background px-3 text-[13.5px] focus-ring";

/** Colour of each meal in the day bar, as CSS variable names. */
const MEAL_COLOR: Record<MealKind, string> = {
  breakfast: "--primary",
  lunch: "--accent-2",
  snack: "--accent-9",
  dinner: "--accent-1",
};

const kcal = (n: number) => n.toLocaleString("en-IN");

/** A text box value as a number, or NaN when empty or not a number. */
const num = (s: string) => (s.trim() === "" ? NaN : Number(s));

export function Calories() {
  const log = useMyFoodLog();
  const settings = useMyCalorieSettings();
  const userId = useApp((s) => s.currentUserId);
  const addFood = useApp((s) => s.addFood);
  const removeFood = useApp((s) => s.removeFood);

  const today = useMemo(() => todayISO(), []);
  const [date, setDate] = useState(today);

  const target = settings ? calorieTarget(settings).target : undefined;
  const total = dayTotal(log, userId, date);
  const status = targetStatus(total, target);
  const meals = mealTotals(log, userId, date);
  const dayEntries = entriesFor(log, userId, date);
  const week = useMemo(() => recentTotals(log, userId, today, 7), [log, userId, today]);
  const weekMax = Math.max(target ?? 0, ...week.map((d) => d.total), 1);

  const barScale = Math.max(target ?? 0, total, 1);
  const diff = target ? target - total : 0;

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Utensils className="size-6" />
          </div>
          <div>
            <p className="text-[12.5px] font-medium text-muted-foreground">Fuel · private to you</p>
            <h1 className="text-[28px] font-black uppercase leading-none tracking-tight sm:text-[32px]">Calories</h1>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-full bg-secondary p-1">
          <button
            onClick={() => setDate(shiftDate(date, -1))}
            aria-label="Previous day"
            className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-background focus-ring"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            onClick={() => setDate(today)}
            className="min-w-[120px] px-2 text-center text-[13px] font-semibold focus-ring"
            aria-label="Jump to today"
          >
            {date === today ? "Today" : longDate(date)}
          </button>
          <button
            onClick={() => setDate(shiftDate(date, 1))}
            disabled={date >= today}
            aria-label="Next day"
            className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-background focus-ring disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </header>

      {/* Day total */}
      <Card>
        <CardContent className="space-y-3 p-4 sm:p-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-[64px] font-black leading-[0.9] tracking-[-0.05em] tnum">{kcal(total)}</div>
              <div className="mt-1 text-[12px] font-medium text-muted-foreground">
                kcal eaten{target ? ` · target ${kcal(target)}` : ""}
              </div>
            </div>
            {target ? (
              <div
                className={cn(
                  "rounded-full px-3 py-1 text-[12px] font-semibold",
                  status === "over" && "bg-destructive/15 text-destructive",
                  status === "on" && "bg-[hsl(var(--success))]/15 text-[hsl(var(--success))]",
                  status === "under" && "bg-secondary text-muted-foreground",
                )}
              >
                {status === "over"
                  ? `${kcal(Math.abs(diff))} over`
                  : status === "on"
                    ? "On target"
                    : `${kcal(diff)} left`}
              </div>
            ) : null}
          </div>

          {target ? null : (
            <p className="rounded-xl bg-primary/10 p-3 text-[12.5px] leading-relaxed text-primary">
              Work out your daily target with the calculator below to see how today compares.
            </p>
          )}

          {/* One bar split by meal, scaled to the target (or to the total once it goes over). */}
          <div
            className="flex h-[18px] gap-[3px] overflow-hidden rounded-md bg-secondary"
            role="img"
            aria-label="Calories by meal"
          >
            {MEALS.map((m) => (
              <i
                key={m.id}
                className="block h-full transition-all"
                style={{ width: `${(meals[m.id] / barScale) * 100}%`, background: `hsl(var(${MEAL_COLOR[m.id]}))` }}
              />
            ))}
          </div>
          <div className="flex justify-between gap-2">
            {MEALS.map((m) => (
              <div key={m.id} className="min-w-0">
                <div className="flex items-center gap-1.5 whitespace-nowrap text-[10px] font-extrabold uppercase tracking-[0.03em] text-muted-foreground">
                  <i
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-[2px]"
                    style={{ background: `hsl(var(${MEAL_COLOR[m.id]}))` }}
                  />
                  {m.label}
                </div>
                <div className="text-[16px] font-black tnum">{kcal(meals[m.id])}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <AddFood date={date} onAdd={addFood} />

      {/* What was eaten */}
      <Card>
        <CardContent className="space-y-1 p-2 sm:p-3">
          {dayEntries.length === 0 ? (
            <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">
              Nothing logged for this day yet.
            </p>
          ) : (
            MEALS.map((m) => {
              const rows = dayEntries.filter((e) => e.meal === m.id);
              if (rows.length === 0) return null;
              return (
                <div key={m.id} className="px-1.5 py-1.5">
                  <div className="px-1 pb-1 text-[11.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {m.emoji} {m.label}
                  </div>
                  {rows.map((e) => (
                    <div key={e.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-accent/50">
                      <div className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{e.name}</div>
                      <div className="shrink-0 text-[13.5px] font-bold tnum">{kcal(e.calories)}</div>
                      <button
                        onClick={() => void removeFood(e.id)}
                        aria-label={`Remove ${e.name}`}
                        className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-destructive focus-ring"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Last 7 days */}
      <Card>
        <CardContent className="space-y-3 p-4 sm:p-5">
          <div className="text-[13px] font-semibold">Last 7 days</div>
          <div className="flex h-28 items-end gap-2" role="img" aria-label="Calories eaten each of the last 7 days">
            {week.map((d) => (
              <button
                key={d.date}
                onClick={() => setDate(d.date)}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-1 focus-ring"
                aria-label={`${longDate(d.date)}: ${kcal(d.total)} kcal`}
              >
                <div className="text-[10px] font-semibold text-muted-foreground tnum">
                  {d.total > 0 ? kcal(d.total) : ""}
                </div>
                <div
                  className={cn(
                    "w-full rounded-t-md transition-all",
                    d.date === date ? "bg-primary" : "bg-primary/35 group-hover:bg-primary/60",
                  )}
                  style={{ height: `${Math.max(d.total > 0 ? 6 : 2, Math.round((d.total / weekMax) * 70))}px` }}
                />
                <div className="text-[10.5px] text-muted-foreground">
                  {new Date(`${d.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "narrow" })}
                </div>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Calculator />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Add food                                                                    */
/* -------------------------------------------------------------------------- */

function AddFood({
  date,
  onAdd,
}: {
  date: string;
  onAdd: (e: { date: string; meal: MealKind; name: string; calories: number }) => Promise<void>;
}) {
  const [meal, setMeal] = useState<MealKind>("lunch");
  const [name, setName] = useState("");
  // Set when the food was picked from the list; null for something typed in.
  const [food, setFood] = useState<Food | null>(null);
  const [unit, setUnit] = useState<Unit>("serving");
  // Calories per serving, or per 100 g, depending on `unit`.
  const [kcalBasis, setKcalBasis] = useState("");
  const [amount, setAmount] = useState("1");

  const matches = useMemo(() => searchFoods(name, 8), [name]);

  const basisFor = (f: Food, u: Unit) => String(u === "serving" ? f.kcal : kcalPer100(f));
  const amountFor = (f: Food, u: Unit) => String(u === "serving" ? 1 : f.grams);

  function pick(f: Food) {
    setFood(f);
    setName(f.name);
    setUnit("serving");
    setKcalBasis(basisFor(f, "serving"));
    setAmount(amountFor(f, "serving"));
  }

  function switchUnit(next: Unit) {
    if (next === unit) return;
    setUnit(next);
    if (food) {
      setKcalBasis(basisFor(food, next));
      setAmount(amountFor(food, next));
    } else {
      // Their own food: the old number meant something else, so start again.
      setKcalBasis("");
      setAmount(next === "serving" ? "1" : "100");
    }
  }

  const qty = num(amount);
  const calories = kcalForAmount(unit, num(kcalBasis), qty);
  const valid = name.trim().length > 0 && Number.isFinite(calories) && calories <= 5000;

  async function submit() {
    if (!valid) return;
    const base = name.trim();
    const label = unit === "g" ? `${base} · ${qty} g` : qty === 1 ? base : `${base} × ${qty}`;
    await onAdd({ date, meal, name: label, calories });
    setName("");
    setFood(null);
    setUnit("serving");
    setKcalBasis("");
    setAmount("1");
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-4 sm:p-5">
        <div className="text-[13px] font-semibold">Add food</div>

        <div className="grid gap-3 sm:grid-cols-[150px_1fr]">
          <div className="space-y-1.5">
            <Label htmlFor="meal">Meal</Label>
            <select id="meal" className={SELECT_CLASS} value={meal} onChange={(e) => setMeal(e.target.value as MealKind)}>
              {MEALS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="food-name">What did you eat?</Label>
            <Input
              id="food-name"
              value={name}
              maxLength={60}
              placeholder="Search roti, paneer, banana, or type your own"
              onChange={(e) => {
                setName(e.target.value);
                // Typing past a picked food turns it into your own food.
                if (food && e.target.value !== food.name) setFood(null);
              }}
            />
          </div>
        </div>

        {!food ? (
          <div className="flex flex-wrap gap-1.5" aria-label={name.trim() ? "Matching foods" : "Common foods"}>
            {matches.map((f) => (
              <button
                key={f.id}
                onClick={() => pick(f)}
                className="rounded-full border border-border px-3 py-1 text-[12px] font-medium hover:bg-accent/50 focus-ring"
              >
                {f.name} <span className="text-muted-foreground">· {f.kcal}</span>
              </button>
            ))}
            {name.trim() && matches.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">
                Not in the list. Enter its calories below and it will be saved as your own food.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label>Measure it in</Label>
          <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Measure in">
            {(
              [
                { id: "serving", label: "Servings" },
                { id: "g", label: "Grams or ml" },
              ] as { id: Unit; label: string }[]
            ).map((u) => (
              <button
                key={u.id}
                type="button"
                role="radio"
                aria-checked={unit === u.id}
                onClick={() => switchUnit(u.id)}
                className={cn(
                  "h-10 rounded-xl border-[1.5px] text-[12.5px] font-extrabold uppercase transition-colors focus-ring",
                  unit === u.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary",
                )}
              >
                {u.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="kcal-basis">
              {unit === "serving" ? "kcal per serving" : "kcal per 100 g"}
              {food && unit === "serving" ? ` (${food.serving})` : ""}
            </Label>
            <Input
              id="kcal-basis"
              inputMode="decimal"
              value={kcalBasis}
              placeholder={unit === "serving" ? "e.g. 100" : "e.g. 265"}
              onChange={(e) => setKcalBasis(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="amount">{unit === "serving" ? "How many servings" : "Amount (g or ml)"}</Label>
            <Input id="amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <Button onClick={() => void submit()} disabled={!valid} className="col-span-2 sm:col-span-1">
            <Plus /> Add {Number.isFinite(calories) && calories > 0 ? `${kcal(calories)} kcal` : ""}
          </Button>
        </div>

        <p className="text-[11.5px] text-muted-foreground">
          {food && unit === "g"
            ? `One serving (${food.serving}) weighs about ${food.grams} g. `
            : ""}
          Calories are typical values. Check the label or weigh your food when it matters.
        </p>
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Calculator                                                                  */
/* -------------------------------------------------------------------------- */

function Calculator() {
  const saved = useMyCalorieSettings();
  const save = useApp((s) => s.saveCalorieSettings);

  const [sex, setSex] = useState<Sex>(saved?.sex ?? "male");
  const [age, setAge] = useState(String(saved?.age ?? 21));
  const [height, setHeight] = useState(String(saved?.heightCm ?? 170));
  const [weight, setWeight] = useState(String(saved?.weightKg ?? 65));
  const [activity, setActivity] = useState<ActivityLevel>(saved?.activity ?? "moderate");
  const [goal, setGoal] = useState<CalorieGoal>(saved?.goal ?? "lose");
  const [justSaved, setJustSaved] = useState(false);

  const inputs = {
    sex,
    age: num(age),
    heightCm: num(height),
    weightKg: num(weight),
    activity,
    goal,
  };
  const valid =
    inputs.age >= 10 && inputs.age <= 100 &&
    inputs.heightCm >= 100 && inputs.heightCm <= 250 &&
    inputs.weightKg >= 25 && inputs.weightKg <= 250;

  const result = valid ? calorieTarget(inputs) : null;
  const body = valid ? bmi(inputs.heightCm, inputs.weightKg) : null;

  async function onSave() {
    if (!valid) return;
    await save(inputs);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2500);
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div>
          <div className="text-[13px] font-semibold">Daily calorie calculator</div>
          <p className="text-[12px] text-muted-foreground">
            Work out how much to eat each day for your goal. Saved only for you.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="sex">Sex</Label>
            <select id="sex" className={SELECT_CLASS} value={sex} onChange={(e) => setSex(e.target.value as Sex)}>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="age">Age</Label>
            <Input id="age" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="height">Height (cm)</Label>
            <Input id="height" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="weight">Weight (kg)</Label>
            <Input id="weight" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="activity">Activity</Label>
            <select
              id="activity"
              className={SELECT_CLASS}
              value={activity}
              onChange={(e) => setActivity(e.target.value as ActivityLevel)}
            >
              {(Object.keys(ACTIVITY) as ActivityLevel[]).map((a) => (
                <option key={a} value={a}>
                  {ACTIVITY[a].label} · {ACTIVITY[a].hint}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="goal">Goal</Label>
            <select id="goal" className={SELECT_CLASS} value={goal} onChange={(e) => setGoal(e.target.value as CalorieGoal)}>
              {(Object.keys(GOALS) as CalorieGoal[]).map((g) => (
                <option key={g} value={g}>
                  {GOALS[g].label} · {GOALS[g].hint}
                </option>
              ))}
            </select>
          </div>
        </div>

        {result && body ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <Stat label="At rest (BMR)" value={kcal(result.bmr)} />
              <Stat label="Maintenance" value={kcal(result.maintenance)} />
              <Stat label="Your target" value={kcal(result.target)} highlight />
            </div>
            <p className="text-[12px] text-muted-foreground">
              BMI {body.value} · {body.band}. These are estimates, accurate to roughly 10%. If you have a medical
              condition, check with a doctor before changing how you eat.
            </p>
          </div>
        ) : (
          <p className="text-[12.5px] text-muted-foreground">
            Enter an age of 10 to 100, a height of 100 to 250 cm and a weight of 25 to 250 kg.
          </p>
        )}

        <div className="flex items-center gap-3">
          <Button onClick={() => void onSave()} disabled={!valid}>
            Use this as my target
          </Button>
          {justSaved ? <span className="text-[12.5px] font-medium text-[hsl(var(--success))]">Saved</span> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={cn("rounded-xl px-3 py-2.5 text-center", highlight ? "bg-primary/10" : "bg-secondary/60")}>
      <div className={cn("text-[18px] font-extrabold leading-none tnum", highlight && "text-primary")}>{value}</div>
      <div className="mt-1 text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  );
}
