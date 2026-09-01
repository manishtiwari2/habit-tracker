import { useState } from "react";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Compass,
  DollarSign,
  Heart,
  Plus,
  Target,
  Trash2,
  Trophy,
  Zap,
} from "lucide-react";
import confetti from "canvas-confetti";
import type { GoalCategory, PairGoal } from "@/lib/types";
import { useApp } from "@/lib/store";
import { USERS } from "@/lib/seed";
import { completionSet, currentStreak } from "@/lib/stats";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/common/Avatar";
import { BadgesDrawer } from "@/components/common/BadgesDrawer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";

const CATEGORY_META: Record<GoalCategory, { label: string; icon: any; color: string }> = {
  travel: { label: "Travel ✈️", icon: Compass, color: "text-blue-500 bg-blue-500/10" },
  health: { label: "Health 💪", icon: Zap, color: "text-emerald-500 bg-emerald-500/10" },
  learning: { label: "Learning 📚", icon: BookOpen, color: "text-purple-500 bg-purple-500/10" },
  relationship: { label: "Relationship ❤️", icon: Heart, color: "text-rose-500 bg-rose-500/10" },
  finance: { label: "Finance 💰", icon: DollarSign, color: "text-amber-500 bg-amber-500/10" },
  lifestyle: { label: "Lifestyle 🌟", icon: Target, color: "text-indigo-500 bg-indigo-500/10" },
};

function fireConfetti() {
  try {
    void confetti({
      particleCount: 100,
      spread: 80,
      origin: { y: 0.5 },
      colors: ["#f59e0b", "#ec4899", "#3b82f6", "#10b981", "#8b5cf6"],
    });
  } catch {
    /* fallback */
  }
}

export function Goals() {
  const data = useApp((s) => s.data);
  const goals = data.goals || [];
  const challenges = data.challenges || [];
  const saveGoal = useApp((s) => s.saveGoal);
  const removeGoal = useApp((s) => s.removeGoal);
  const updateGoalProgress = useApp((s) => s.updateGoalProgress);
  const toggleGoalCompleted = useApp((s) => s.toggleGoalCompleted);

  const [tab, setTab] = useState<"goals" | "challenges">("goals");
  const [categoryFilter, setCategoryFilter] = useState<"all" | GoalCategory>("all");
  const [openCreate, setOpenCreate] = useState(false);

  // New goal form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<GoalCategory>("travel");
  const [targetDate, setTargetDate] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [unit, setUnit] = useState("");

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const newGoal: PairGoal = {
      id: `g_${Date.now()}`,
      title: title.trim(),
      description: description.trim() || undefined,
      category,
      targetDate: targetDate || undefined,
      completed: false,
      targetAmount: targetAmount ? parseFloat(targetAmount) : undefined,
      currentAmount: targetAmount ? 0 : undefined,
      unit: unit.trim() || undefined,
    };

    await saveGoal(newGoal);
    setTitle("");
    setDescription("");
    setTargetDate("");
    setTargetAmount("");
    setUnit("");
    setOpenCreate(false);
    fireConfetti();
  };

  const handleProgressIncrement = async (goal: PairGoal, delta: number) => {
    const nextVal = Math.max(0, (goal.currentAmount || 0) + delta);
    const willComplete = goal.targetAmount ? nextVal >= goal.targetAmount : false;
    await updateGoalProgress(goal.id, nextVal);

    if (willComplete && !goal.completed) {
      fireConfetti();
    }
  };

  const handleToggle = async (goalId: string, currentlyCompleted: boolean) => {
    await toggleGoalCompleted(goalId);
    if (!currentlyCompleted) {
      fireConfetti();
    }
  };

  const filteredGoals = goals.filter(
    (g) => categoryFilter === "all" || g.category === categoryFilter
  );

  // Compute live challenge metrics for Manish & Anuradha
  const manishTotalTicks = data.completions.filter((c) => c.userId === "manish").length;
  const anuradhaTotalTicks = data.completions.filter((c) => c.userId === "anuradha").length;

  const cSet = completionSet(data.completions);

  const manishMaxStreak = data.habits
    .filter((h) => h.userId === "manish")
    .reduce((max, h) => Math.max(max, currentStreak(h, cSet)), 0);

  const anuradhaMaxStreak = data.habits
    .filter((h) => h.userId === "anuradha")
    .reduce((max, h) => Math.max(max, currentStreak(h, cSet)), 0);

  return (
    <div className="space-y-6">
      {/* ---------------------------------------------------------------- */}
      {/* Header & Badges Link                                              */}
      {/* ---------------------------------------------------------------- */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px]">
            Goals & Partner Challenges
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Build milestones together, tackle challenges, and celebrate every victory.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <BadgesDrawer />
          <Button size="sm" onClick={() => setOpenCreate(true)}>
            <Plus className="size-4" /> Add pair goal
          </Button>
        </div>
      </header>

      {/* ---------------------------------------------------------------- */}
      {/* View Selector Tabs                                               */}
      {/* ---------------------------------------------------------------- */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <button
          onClick={() => setTab("goals")}
          className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] font-semibold transition-all ${
            tab === "goals"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          }`}
        >
          <Target className="size-4" /> Shared Bucket List ({goals.length})
        </button>

        <button
          onClick={() => setTab("challenges")}
          className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] font-semibold transition-all ${
            tab === "challenges"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          }`}
        >
          <Trophy className="size-4" /> Partner Challenges ({challenges.length})
        </button>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Shared Bucket List View                                          */}
      {/* ---------------------------------------------------------------- */}
      {tab === "goals" ? (
        <div className="space-y-5">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setCategoryFilter("all")}
              className={`rounded-xl px-3 py-1.5 text-[12px] font-medium transition-all ${
                categoryFilter === "all"
                  ? "bg-foreground text-background font-bold"
                  : "bg-muted/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              All Categories
            </button>
            {(Object.keys(CATEGORY_META) as GoalCategory[]).map((cat) => {
              const meta = CATEGORY_META[cat];
              return (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-xl px-3 py-1.5 text-[12px] font-medium transition-all ${
                    categoryFilter === cat
                      ? "bg-foreground text-background font-bold"
                      : "bg-muted/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          {filteredGoals.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
                <div className="grid size-12 place-items-center rounded-2xl bg-muted/60 text-muted-foreground">
                  <Target className="size-6" />
                </div>
                <p className="text-sm font-medium text-foreground">No goals in this category</p>
                <p className="max-w-[280px] text-[12.5px] text-muted-foreground">
                  Create your first joint bucket list goal to track your milestones together.
                </p>
                <Button size="sm" className="mt-2" onClick={() => setOpenCreate(true)}>
                  <Plus className="size-4" /> Add pair goal
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredGoals.map((goal) => {
                const meta = CATEGORY_META[goal.category] || CATEGORY_META.lifestyle;
                const IconComponent = meta.icon;
                const hasNumericTarget =
                  goal.targetAmount !== undefined && goal.targetAmount > 0;
                const pct = hasNumericTarget
                  ? Math.min(100, Math.round(((goal.currentAmount || 0) / goal.targetAmount!) * 100))
                  : goal.completed
                  ? 100
                  : 0;

                return (
                  <Card
                    key={goal.id}
                    className={`relative flex flex-col justify-between overflow-hidden transition-all ${
                      goal.completed ? "bg-muted/20 border-emerald-500/30" : "hover:border-foreground/20"
                    }`}
                  >
                    <CardContent className="p-5 space-y-4">
                      {/* Top Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className={`grid size-9 place-items-center rounded-xl ${meta.color}`}>
                            <IconComponent className="size-4.5" />
                          </div>
                          <div>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                              {meta.label}
                            </span>
                            <h3
                              className={`text-[15px] font-bold leading-tight ${
                                goal.completed ? "line-through text-muted-foreground" : "text-foreground"
                              }`}
                            >
                              {goal.title}
                            </h3>
                          </div>
                        </div>

                        <button
                          onClick={() => handleToggle(goal.id, goal.completed)}
                          title={goal.completed ? "Mark in progress" : "Mark completed"}
                          className="shrink-0 text-muted-foreground hover:text-emerald-500 transition-colors"
                        >
                          {goal.completed ? (
                            <CheckCircle2 className="size-6 text-emerald-500 fill-emerald-500/20" />
                          ) : (
                            <Circle className="size-6 text-muted-foreground/60" />
                          )}
                        </button>
                      </div>

                      {goal.description ? (
                        <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                          {goal.description}
                        </p>
                      ) : null}

                      {/* Numeric Progress Bar */}
                      {hasNumericTarget ? (
                        <div className="space-y-2 pt-1">
                          <div className="flex items-center justify-between text-[12px] font-medium">
                            <span className="text-muted-foreground">Progress</span>
                            <span className="font-bold text-foreground">
                              {goal.unit === "$" ? `$${goal.currentAmount || 0}` : goal.currentAmount || 0} /{" "}
                              {goal.unit === "$" ? `$${goal.targetAmount}` : `${goal.targetAmount} ${goal.unit || ""}`}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full bg-primary transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>

                          {/* Quick Increment Buttons */}
                          {!goal.completed ? (
                            <div className="flex items-center justify-end gap-1.5 pt-1">
                              <button
                                onClick={() => handleProgressIncrement(goal, -1)}
                                className="rounded-lg border border-border px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-accent"
                              >
                                -1
                              </button>
                              <button
                                onClick={() => handleProgressIncrement(goal, 1)}
                                className="rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary/20"
                              >
                                +1
                              </button>
                              <button
                                onClick={() => handleProgressIncrement(goal, 10)}
                                className="rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary/20"
                              >
                                +10
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {/* Footer Info & Actions */}
                      <div className="flex items-center justify-between border-t border-border/50 pt-3 text-[11.5px] text-muted-foreground">
                        {goal.targetDate ? (
                          <div className="flex items-center gap-1.5">
                            <Calendar className="size-3.5" />
                            <span>Target: {goal.targetDate}</span>
                          </div>
                        ) : (
                          <span>Continuous Goal</span>
                        )}

                        <button
                          onClick={() => removeGoal(goal.id)}
                          aria-label="Delete goal"
                          className="hover:text-destructive transition-colors"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ---------------------------------------------------------------- */
        /* Partner Challenges View                                          */
        /* ---------------------------------------------------------------- */
        <div className="space-y-4">
          {challenges.map((challenge) => {
            const isSprint = challenge.kind === "streak_sprint";
            const manishVal = isSprint ? manishMaxStreak : manishTotalTicks;
            const anuradhaVal = isSprint ? anuradhaMaxStreak : anuradhaTotalTicks;

            const manishPct = Math.min(100, Math.round((manishVal / challenge.targetValue) * 100));
            const anuradhaPct = Math.min(100, Math.round((anuradhaVal / challenge.targetValue) * 100));

            return (
              <Card key={challenge.id} className="p-5">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                          {challenge.durationDays}-Day Challenge
                        </span>
                      </div>
                      <h3 className="text-[17px] font-bold tracking-tight text-foreground">
                        {challenge.title}
                      </h3>
                      <p className="text-[13px] text-muted-foreground">{challenge.description}</p>
                    </div>
                  </div>

                  {/* Side by side partner progress bars */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
                    {/* Manish Progress */}
                    <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Avatar user={USERS.manish} size={26} />
                          <span className="text-[13px] font-bold">Manish</span>
                        </div>
                        <span className="text-[12px] font-semibold text-primary">
                          {manishVal} / {challenge.targetValue} {challenge.unit}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full bg-[hsl(var(--u-manish))] transition-all duration-500"
                          style={{ width: `${manishPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Anuradha Progress */}
                    <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Avatar user={USERS.anuradha} size={26} />
                          <span className="text-[13px] font-bold">Anuradha</span>
                        </div>
                        <span className="text-[12px] font-semibold text-primary">
                          {anuradhaVal} / {challenge.targetValue} {challenge.unit}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full bg-[hsl(var(--u-anuradha))] transition-all duration-500"
                          style={{ width: `${anuradhaPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Create Pair Goal Dialog                                           */}
      {/* ---------------------------------------------------------------- */}
      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent className="max-w-[460px]">
          <DialogHeader>
            <DialogTitle>Add Pair Goal</DialogTitle>
            <DialogDescription>
              Create a new bucket list milestone or target for both of you to achieve together.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4 py-2">
            <Field label="Goal Title">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Visit Paris, Run a 5K, Save $3000"
                required
              />
            </Field>

            <Field label="Category">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GoalCategory)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-[13px] focus-ring"
              >
                {(Object.keys(CATEGORY_META) as GoalCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Description" hint="Optional details or plan">
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Why is this milestone important to us?"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Target Amount" hint="Optional e.g. 5000">
                <Input
                  type="number"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  placeholder="5000"
                />
              </Field>
              <Field label="Unit" hint="e.g. $, km, books">
                <Input
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="$"
                />
              </Field>
            </div>

            <Field label="Target Completion Date">
              <Input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </Field>

            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => setOpenCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!title.trim()}>
                Create Goal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
