import { useEffect, useRef } from "react";
import { CheckCheck, RotateCcw } from "lucide-react";
import type { Habit, MonthKey } from "@/lib/types";
import {
  DOW_SHORT,
  dayNumber,
  dayOfWeek,
  isFuture,
  isToday,
  isWeekend,
  monthDays,
  relativeDay,
} from "@/lib/date";
import { categoryHue } from "@/lib/categories";
import { isScheduled } from "@/lib/stats";
import type { HabitStats } from "@/lib/types";
import { HabitCheckRow } from "@/components/today/HabitCheckRow";
import { Button } from "@/components/ui/button";
import { CardLabel } from "@/components/ui/card";
import { cn, pct } from "@/lib/utils";

interface Props {
  month: MonthKey;
  stats: HabitStats[];
  focusDate: string;
  onFocusDate: (iso: string) => void;
  isDone: (habitId: string, date: string) => boolean;
  onToggle: (habit: Habit, date: string) => void;
  onSetDay: (habitIds: string[], date: string, next: boolean) => void;
  dayPct: (date: string) => number;
}

/**
 * Mobile is not the desktop grid shrunk down — a 31-column table is unusable
 * on a phone. Instead: pick a day from a scrollable strip, then check that
 * day's habits as a normal list, with a per-habit month chain underneath for
 * the overview the grid would have given.
 */
export function MobileTracker({
  month,
  stats,
  focusDate,
  onFocusDate,
  isDone,
  onToggle,
  onSetDay,
  dayPct,
}: Props) {
  const days = monthDays(month);
  const stripRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  // Centre the chosen day in the strip. scrollIntoView() would also scroll the
  // PAGE vertically (pushing the heading under the sticky header), so drive the
  // container's own scrollLeft instead.
  useEffect(() => {
    const strip = stripRef.current;
    const chip = activeRef.current;
    if (!strip || !chip) return;
    const chipLeft = chip.offsetLeft;
    const chipRight = chipLeft + chip.clientWidth;
    const visibleLeft = strip.scrollLeft;
    const visibleRight = visibleLeft + strip.clientWidth;

    // Only auto-scroll if the selected chip is outside or near the viewport edges
    if (chipLeft < visibleLeft + 30 || chipRight > visibleRight - 30) {
      strip.scrollTo({
        left: chipLeft - strip.clientWidth / 2 + chip.clientWidth / 2,
        behavior: "smooth",
      });
    }
  }, [focusDate, month.month, month.year]);

  const scheduled = stats.filter((s) => isScheduled(s.habit, focusDate));
  const doneIds = scheduled.filter((s) => isDone(s.habit.id, focusDate)).map((s) => s.habit.id);
  const openIds = scheduled.filter((s) => !isDone(s.habit.id, focusDate)).map((s) => s.habit.id);
  const future = isFuture(focusDate);

  return (
    <div className="space-y-5">
      {/* -------------------- Day strip -------------------- */}
      <div ref={stripRef} className="no-scrollbar -mx-4 overflow-x-auto px-4">
        <div className="flex gap-1.5 pb-1">
          {days.map((d) => {
            const active = d === focusDate;
            const p = dayPct(d);
            const today = isToday(d);
            const fut = isFuture(d);

            return (
              <button
                key={d}
                ref={active ? activeRef : undefined}
                onClick={() => onFocusDate(d)}
                aria-pressed={active}
                className={cn(
                  "relative w-[46px] shrink-0 rounded-2xl border px-1 py-2 transition-all duration-150 focus-ring",
                  active
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "border-border bg-card",
                  fut && !active && "opacity-45",
                )}
              >
                <div
                  className={cn(
                    "text-[9.5px] font-medium leading-none",
                    active
                      ? "text-primary-foreground/75"
                      : isWeekend(d)
                        ? "text-muted-foreground/50"
                        : "text-muted-foreground",
                  )}
                >
                  {DOW_SHORT[dayOfWeek(d)]}
                </div>
                <div className="mt-1 text-[15px] font-bold leading-none tnum">{dayNumber(d)}</div>

                {/* Completion sliver — the strip doubles as a month overview */}
                <div
                  className={cn(
                    "mx-auto mt-1.5 h-[3px] w-6 overflow-hidden rounded-full",
                    active ? "bg-primary-foreground/25" : "bg-muted",
                  )}
                >
                  {!fut ? (
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${p * 100}%`,
                        background: active
                          ? "hsl(var(--primary-foreground))"
                          : "hsl(var(--success))",
                      }}
                    />
                  ) : null}
                </div>

                {today && !active ? (
                  <span className="absolute right-1.5 top-1.5 block size-1.5 rounded-full bg-primary" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* -------------------- Selected day -------------------- */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <CardLabel>{relativeDay(focusDate)}</CardLabel>
            <p className="mt-0.5 text-[13px] text-muted-foreground tnum">
              {doneIds.length} of {scheduled.length} complete
            </p>
          </div>
          <div className="flex gap-1.5">
            <Button
              size="icon-sm"
              variant="outline"
              aria-label="Check all"
              disabled={future || openIds.length === 0}
              onClick={() => onSetDay(openIds, focusDate, true)}
            >
              <CheckCheck />
            </Button>
            <Button
              size="icon-sm"
              variant="outline"
              aria-label="Reset day"
              disabled={doneIds.length === 0}
              onClick={() => onSetDay(doneIds, focusDate, false)}
            >
              <RotateCcw />
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          {scheduled.map(({ habit, currentStreak }) => (
            <HabitCheckRow
              key={habit.id}
              habit={habit}
              done={isDone(habit.id, focusDate)}
              streak={currentStreak}
              disabled={future}
              onToggle={() => onToggle(habit, focusDate)}
            />
          ))}
          {scheduled.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              Nothing scheduled for this day.
            </p>
          ) : null}
        </div>
      </div>

      {/* -------------------- Month chains -------------------- */}
      <div>
        <CardLabel className="mb-3 block">Month at a glance</CardLabel>
        <div className="space-y-3">
          {stats.map(({ habit, rate, done, target }) => {
            const hue = categoryHue(habit.category);
            return (
              <div key={habit.id} className="rounded-2xl border border-border bg-card p-3.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="grid size-7 shrink-0 place-items-center rounded-lg text-[14px]"
                    style={{ background: `hsl(${hue} / 0.13)` }}
                    aria-hidden="true"
                  >
                    {habit.emoji}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">
                    {habit.name}
                  </span>
                  <span className="shrink-0 text-[12.5px] font-semibold tnum">{pct(rate)}</span>
                </div>

                {/* One dot per day — the chain, at a phone-friendly size */}
                <div className="mt-3 flex flex-wrap gap-[3px]">
                  {days.map((d) => {
                    const checked = isDone(habit.id, d);
                    const sched = isScheduled(habit, d);
                    const fut = isFuture(d);
                    return (
                      <button
                        key={d}
                        onClick={() => onFocusDate(d)}
                        aria-label={`Day ${dayNumber(d)}`}
                        className={cn(
                          "size-[13px] rounded-[4px] transition-transform active:scale-90",
                          isToday(d) && "ring-1 ring-primary ring-offset-1 ring-offset-card",
                        )}
                        style={{
                          background: checked
                            ? `hsl(${hue})`
                            : !sched || fut
                              ? "hsl(var(--muted) / 0.45)"
                              : "hsl(var(--muted))",
                        }}
                      />
                    );
                  })}
                </div>

                <p className="mt-2.5 text-[11.5px] text-muted-foreground tnum">
                  {done} of {target} this month
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
