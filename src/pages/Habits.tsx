import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Flame, Layers, Lock, Pencil, Plus } from "lucide-react";
import type { Habit } from "@/lib/types";
import { useApp, useCurrentProfile } from "@/lib/store";
import { allHabits, completionSet, currentStreak, habitStatsForMonth } from "@/lib/stats";
import { categoryHue, categoryLabel } from "@/lib/categories";
import { monthLabel } from "@/lib/date";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Meter } from "@/components/common/Meter";
import { HabitDialog } from "@/components/habits/HabitDialog";
import { RoutineMixDialog } from "@/components/habits/RoutineMixDialog";
import { PersonalCommitmentsSection } from "@/components/commitments/PersonalCommitmentsSection";
import { cn, pct } from "@/lib/utils";

function frequencyLabel(h: Habit): string {
  if (h.frequency.kind === "daily") return "Every day";
  if (h.frequency.kind === "weekly") return `${h.frequency.daysOfWeek.length}× a week`;
  return `${h.frequency.timesPerMonth}× a month`;
}

export function Habits() {
  const data = useApp((s) => s.data);
  const currentUserId = useApp((s) => s.currentUserId);
  const month = useApp((s) => s.month);
  const focusDate = useApp((s) => s.focusDate);
  const saveHabit = useApp((s) => s.saveHabit);
  const reorderHabits = useApp((s) => s.reorderHabits);

  const [activeTab, setActiveTab] = useState<"habits" | "commitments">("habits");
  const [editing, setEditing] = useState<Habit | undefined>();
  const [open, setOpen] = useState(false);
  const [mixOpen, setMixOpen] = useState(false);

  const me = useCurrentProfile();
  // Personal Commitments are a private, admin-only surface for now.
  const showCommitments = me.role === "admin";

  const rows = useMemo(() => {
    const mine = data.completions.filter((c) => c.userId === currentUserId);
    const set = completionSet(mine);
    return allHabits(data, currentUserId).map((habit) => ({
      habit,
      stats: habitStatsForMonth(habit, mine, month),
      streak: currentStreak(habit, set),
    }));
  }, [data, currentUserId, month]);

  const active = rows.filter((r) => r.habit.active);
  const paused = rows.filter((r) => !r.habit.active);

  const moveHabit = (habit: Habit, direction: "up" | "down") => {
    const list = active.map((r) => r.habit);
    const idx = list.findIndex((h) => h.id === habit.id);
    if (idx < 0) return;
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;

    const nextList = [...list];
    const [moved] = nextList.splice(idx, 1);
    nextList.splice(targetIdx, 0, moved);
    void reorderHabits(nextList);
  };

  const openNew = () => {
    setEditing(undefined);
    setOpen(true);
  };
  const openEdit = (habit: Habit) => {
    setEditing(habit);
    setOpen(true);
  };

  const renderRow = ({ habit, stats, streak }: (typeof rows)[number]) => {
    const hue = categoryHue(habit.category);
    return (
      <div
        key={habit.id}
        className={cn(
          "flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3.5 transition-colors hover:border-foreground/15 sm:flex-nowrap sm:gap-4 sm:p-4",
          !habit.active && "opacity-60",
        )}
      >
        <span
          className="grid size-10 shrink-0 place-items-center rounded-xl text-[19px]"
          style={{ background: `hsl(${hue} / 0.13)` }}
          aria-hidden="true"
        >
          {habit.emoji}
        </span>

        <div className="min-w-0 flex-1 basis-[55%]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-[14.5px] font-semibold">{habit.name}</span>
            <Badge variant="outline" style={{ color: `hsl(${hue})`, borderColor: `hsl(${hue} / 0.3)` }}>
              {categoryLabel(habit.category)}
            </Badge>
            {streak > 0 ? (
              <Badge variant="warning">
                <Flame className="size-3" />
                {streak}d
              </Badge>
            ) : null}
          </div>
          {habit.description ? (
            <p className="mt-1 line-clamp-1 text-[12.5px] text-muted-foreground">
              {habit.description}
            </p>
          ) : null}
          <p className="mt-1 text-[11.5px] text-muted-foreground">
            {frequencyLabel(habit)} · target {habit.targetDays} days
          </p>
        </div>

        <div className="w-full sm:w-[132px] sm:shrink-0">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">{monthLabel(month).split(" ")[0]}</span>
            <span className="text-[13px] font-semibold tnum">{pct(stats.rate)}</span>
          </div>
          <Meter value={stats.rate} hue={hue} height={5} className="mt-1.5" />
          <p className="mt-1 text-[11px] text-muted-foreground tnum">
            {stats.done}/{stats.target} · best {stats.longestStreak}d
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {habit.active ? (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Move habit up"
                disabled={active.findIndex((r) => r.habit.id === habit.id) === 0}
                onClick={() => moveHabit(habit, "up")}
              >
                <ArrowUp className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Move habit down"
                disabled={
                  active.findIndex((r) => r.habit.id === habit.id) === active.length - 1
                }
                onClick={() => moveHabit(habit, "down")}
              >
                <ArrowDown className="size-3.5" />
              </Button>
            </>
          ) : null}
          <Switch
            checked={habit.active}
            aria-label={habit.active ? "Pause habit" : "Resume habit"}
            onCheckedChange={(v) => void saveHabit({ ...habit, active: v })}
          />
          <Button variant="ghost" size="icon-sm" aria-label="Edit" onClick={() => openEdit(habit)}>
            <Pencil />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Top Tab switcher (private commitments surface) */}
      {showCommitments ? (
        <div className="flex items-center gap-1 rounded-xl bg-muted/60 p-1 max-w-fit">
          <button
            onClick={() => setActiveTab("habits")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-[13px] transition-colors",
              activeTab === "habits"
                ? "bg-background text-foreground shadow-sm font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Habits
          </button>
          <button
            onClick={() => setActiveTab("commitments")}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] transition-colors",
              activeTab === "commitments"
                ? "bg-background text-foreground shadow-sm font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Lock className="size-3.5 text-muted-foreground" /> Personal Commitments
          </button>
        </div>
      ) : null}

      {showCommitments && activeTab === "commitments" ? (
        <PersonalCommitmentsSection focusDate={focusDate} />
      ) : (
        <>
          <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px]">Habits</h1>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {active.length} active{paused.length ? ` · ${paused.length} paused` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setMixOpen(true)}>
                <Layers /> Mix a routine
              </Button>
              <Button size="sm" onClick={openNew}>
                <Plus /> New habit
              </Button>
            </div>
          </header>

          {rows.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
                <p className="text-sm text-muted-foreground">Nothing here yet.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button size="sm" onClick={openNew}>
                    <Plus /> Add your first habit
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setMixOpen(true)}>
                    <Layers /> Mix a routine
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">{active.map(renderRow)}</div>
          )}

          {paused.length ? (
            <section>
              <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
                Paused
              </h2>
              <div className="space-y-2.5">{paused.map(renderRow)}</div>
            </section>
          ) : null}

          <HabitDialog open={open} onOpenChange={setOpen} habit={editing} />
          <RoutineMixDialog open={mixOpen} onOpenChange={setMixOpen} />
        </>
      )}
    </div>
  );
}
