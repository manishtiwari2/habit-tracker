import { useMemo, useState } from "react";
import { Flame, Plus, Target } from "lucide-react";
import { useApp } from "@/lib/store";
import { completionSet, monthComparison, monthSummary, activeHabits, isScheduled } from "@/lib/stats";
import { monthDays, monthLabel, monthShort, sameMonth, shiftMonth, isFuture } from "@/lib/date";
import type { Habit, MonthKey } from "@/lib/types";
import { Card, CardContent, CardLabel } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Meter } from "@/components/common/Meter";
import { MonthSelector } from "@/components/tracker/MonthSelector";
import { MonthGrid } from "@/components/tracker/MonthGrid";
import { MobileTracker } from "@/components/tracker/MobileTracker";
import { HabitDialog } from "@/components/habits/HabitDialog";
import { cn, pct } from "@/lib/utils";

export function Tracker() {
  const data = useApp((s) => s.data);
  const currentUserId = useApp((s) => s.currentUserId);
  const month = useApp((s) => s.month);
  const setMonth = useApp((s) => s.setMonth);
  const focusDate = useApp((s) => s.focusDate);
  const setFocusDate = useApp((s) => s.setFocusDate);
  const toggle = useApp((s) => s.toggle);
  const setDay = useApp((s) => s.setDay);

  const [adding, setAdding] = useState(false);

  const handleMonthChange = (nextMonth: MonthKey) => {
    setMonth(nextMonth);
    const nextDays = monthDays(nextMonth);
    setFocusDate(nextDays[0]);
  };

  const view = useMemo(() => {
    const summary = monthSummary(data, currentUserId, month);
    const set = completionSet(data.completions.filter((c) => c.userId === currentUserId));
    const habits = activeHabits(data, currentUserId);

    // Four months centred on the one being viewed — the sheet's edition strip.
    const comparison = monthComparison(data, currentUserId, [
      shiftMonth(month, -1),
      month,
      shiftMonth(month, 1),
      shiftMonth(month, 2),
    ]);

    return { summary, set, habits, comparison };
  }, [data, currentUserId, month]);

  const { summary, set, habits, comparison } = view;

  const isDone = (habitId: string, date: string) => set.has(`${habitId}|${date}`);
  const onToggle = (habit: Habit, date: string) => {
    if (!isFuture(date)) void toggle(habit.id, date);
  };

  // Keep the mobile day strip inside the month being viewed.
  const days = monthDays(month);
  const effectiveFocus = days.includes(focusDate) ? focusDate : days[0];

  const dayPct = (date: string) => {
    const scheduled = habits.filter((h) => isScheduled(h, date));
    if (!scheduled.length) return 0;
    return scheduled.filter((h) => isDone(h.id, date)).length / scheduled.length;
  };

  return (
    // On a phone the tracker itself comes first — the summary and month
    // comparison are context, and burying the check-off grid under them means
    // scrolling past two screens to log a habit.
    <div className="flex flex-col gap-5 sm:gap-6">
      <header className="order-1 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px]">Monthly Tracker</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {monthLabel(month)} · {summary.done} of {summary.target} checks
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthSelector month={month} onChange={handleMonthChange} />
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus /> Habit
          </Button>
        </div>
      </header>

      {/* ---------------------------------------------------------------- */}
      {/* Month summary                                                     */}
      {/* ---------------------------------------------------------------- */}
      <Card className="order-3 lg:order-2">
        <CardContent className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-8">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
              <div>
                <CardLabel>Overall completion</CardLabel>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-[38px] font-bold leading-none tracking-tight tnum">
                    {pct(summary.pct)}
                  </span>
                  <span className="text-[13px] text-muted-foreground tnum">
                    {summary.done} / {summary.target}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 rounded-full bg-orange-500/12 px-2.5 py-1 text-[12px] font-semibold text-orange-600 dark:text-orange-400">
                <Flame className="size-3.5" />
                {summary.maxStreak}d best streak
              </div>
            </div>
            <Meter value={summary.pct} className="mt-4" height={8} />
          </div>

          {/* Week bands 1–5, straight from the sheet's weekly consistency row */}
          <div>
            <CardLabel>Weekly consistency</CardLabel>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {summary.weeks.map((w) => (
                <div key={w.band} className="rounded-xl border border-border px-2 py-2.5 text-center">
                  <div className="text-[10px] font-medium text-muted-foreground">Week {w.band}</div>
                  <div className="mt-1 text-[16px] font-bold leading-none tnum">{pct(w.pct)}</div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground tnum">
                    {w.done}/{w.target}
                  </div>
                  <Meter value={w.pct} height={3} className="mt-1.5" />
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Month-to-month comparison                                         */}
      {/* ---------------------------------------------------------------- */}
      <div className="order-4 grid grid-cols-2 gap-3 lg:order-3 lg:grid-cols-4">
        {comparison.map((m) => {
          const active = sameMonth(m.key, month);
          return (
            <button
              key={`${m.key.year}-${m.key.month}`}
              onClick={() => handleMonthChange(m.key)}
              className={cn(
                "rounded-2xl border p-4 text-left transition-all focus-ring",
                active
                  ? "border-primary/45 bg-primary/[0.055]"
                  : "border-border bg-card hover:border-foreground/15",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold">{monthShort(m.key)}</span>
                {active ? (
                  <span className="rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-primary-foreground">
                    Viewing
                  </span>
                ) : null}
              </div>
              <div className="mt-2 text-[24px] font-bold leading-none tnum">{pct(m.pct)}</div>
              <div className="mt-1 text-[11px] text-muted-foreground tnum">
                {m.done} / {m.target} checks
              </div>
              <Meter value={m.pct} height={4} className="mt-2.5" />
            </button>
          );
        })}
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* The grid itself                                                   */}
      {/* ---------------------------------------------------------------- */}
      {habits.length === 0 ? (
        <Card className="order-2 lg:order-4">
          <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
            <Target className="size-7 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No active habits. Add one to start tracking {monthLabel(month)}.
            </p>
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus /> Add habit
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="order-2 hidden overflow-hidden lg:order-4 lg:block">
            <MonthGrid
              month={month}
              stats={summary.perHabit}
              isDone={isDone}
              onToggle={onToggle}
            />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border px-4 py-3 text-[11.5px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="flex gap-0.5">
                  <span className="size-3 rounded-[5px] bg-[hsl(158_58%_42%)]" />
                  <span className="size-3 rounded-[5px] bg-[hsl(248_64%_56%)]" />
                  <span className="size-3 rounded-[5px] bg-[hsl(38_88%_50%)]" />
                </span>
                Completed — each habit keeps its category colour
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-[5px] bg-muted" /> Missed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-[5px] bg-muted/40" /> Weekend
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-[5px] ring-1 ring-primary/55" /> Today
              </span>
              <span className="ml-auto hidden lg:inline">Click any cell to toggle that day.</span>
            </div>
          </Card>

          <div className="order-2 lg:hidden">
            <MobileTracker
              month={month}
              stats={summary.perHabit}
              focusDate={effectiveFocus}
              onFocusDate={setFocusDate}
              isDone={isDone}
              onToggle={onToggle}
              onSetDay={(ids, date, next) => void setDay(ids, date, next)}
              dayPct={dayPct}
            />
          </div>
        </>
      )}

      <HabitDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}
