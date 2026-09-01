import { Check, Flame } from "lucide-react";
import type { Habit, HabitStats, MonthKey } from "@/lib/types";
import { DOW_SHORT, dayNumber, dayOfWeek, isFuture, isToday, isWeekend, monthDays } from "@/lib/date";
import { categoryHue } from "@/lib/categories";
import { isScheduled } from "@/lib/stats";
import { Meter } from "@/components/common/Meter";
import { cn, pct } from "@/lib/utils";

interface Props {
  month: MonthKey;
  stats: HabitStats[];
  isDone: (habitId: string, date: string) => boolean;
  onToggle: (habit: Habit, date: string) => void;
}

/**
 * Desktop grid: habits down, days across — the reference sheet's shape, which
 * is genuinely the right one for spotting a broken chain at a glance.
 *
 * What keeps it from feeling like a spreadsheet: no cell borders (the grid is
 * read through rhythm and colour, not ruled lines), generous row height, and
 * completed cells carrying the habit's own category hue so each row reads as a
 * distinct chain. The month's rate lives inside the sticky column rather than
 * in a trailing one, so it stays on screen no matter how far you scroll across.
 */
export function MonthGrid({ month, stats, isDone, onToggle }: Props) {
  const days = monthDays(month);

  return (
    <div className="scroll-x overflow-x-auto">
      <div className="min-w-max">
        {/* ---------------- Day header ---------------- */}
        <div className="flex border-b border-border">
          <div className="sticky left-0 z-20 flex w-[272px] shrink-0 items-end justify-between bg-card px-4 py-2.5">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
              Habit
            </span>
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
              Rate
            </span>
          </div>

          <div className="flex gap-[3px] px-1.5 py-1.5">
            {days.map((d) => {
              const today = isToday(d);
              const weekend = isWeekend(d);
              return (
                <div key={d} className="w-[28px] shrink-0 text-center">
                  <div
                    className={cn(
                      "text-[9.5px] font-medium leading-none",
                      weekend ? "text-muted-foreground/45" : "text-muted-foreground/70",
                    )}
                  >
                    {DOW_SHORT[dayOfWeek(d)]}
                  </div>
                  <div
                    className={cn(
                      "mx-auto mt-1 grid size-[19px] place-items-center rounded-md text-[11px] font-semibold tnum",
                      today
                        ? "bg-primary text-primary-foreground"
                        : weekend
                          ? "text-muted-foreground/55"
                          : "text-foreground/75",
                    )}
                  >
                    {dayNumber(d)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ---------------- Habit rows ---------------- */}
        <div>
          {stats.map(({ habit, done, target, rate, currentStreak }, rowIndex) => {
            const hue = categoryHue(habit.category);
            return (
              <div
                key={habit.id}
                className={cn(
                  "group/row flex items-center",
                  rowIndex > 0 && "border-t border-border/55",
                )}
              >
                {/* Sticky identity + rate */}
                <div className="sticky left-0 z-10 flex w-[272px] shrink-0 items-center gap-2.5 bg-card px-4 py-2.5 transition-colors group-hover/row:bg-accent/30">
                  <span
                    className="grid size-7 shrink-0 place-items-center rounded-lg text-[14px]"
                    style={{ background: `hsl(${hue} / 0.13)` }}
                    aria-hidden="true"
                  >
                    {habit.emoji}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium leading-tight">
                      {habit.name}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-muted-foreground tnum">
                      {done}/{target}
                      {currentStreak > 0 ? (
                        <span className="flex items-center gap-0.5 text-orange-500">
                          <Flame className="size-[10px]" />
                          {currentStreak}
                        </span>
                      ) : null}
                    </span>
                  </span>

                  <span className="w-[46px] shrink-0">
                    <span className="block text-right text-[12px] font-semibold tnum">
                      {pct(rate)}
                    </span>
                    <Meter value={rate} hue={hue} height={4} className="mt-1" />
                  </span>
                </div>

                {/* Day cells */}
                <div className="flex gap-[3px] px-1.5 py-1.5 transition-colors group-hover/row:bg-accent/20">
                  {days.map((d) => {
                    const scheduled = isScheduled(habit, d);
                    const checked = isDone(habit.id, d);
                    const future = isFuture(d);
                    const today = isToday(d);
                    const weekend = isWeekend(d);
                    const missed = !checked && scheduled && !future;

                    if (!scheduled) {
                      return (
                        <div
                          key={d}
                          className="grid h-[28px] w-[28px] shrink-0 place-items-center"
                          aria-hidden="true"
                          title="Not scheduled"
                        >
                          <span className="block h-px w-2.5 rounded bg-border" />
                        </div>
                      );
                    }

                    return (
                      <button
                        key={d}
                        onClick={() => onToggle(habit, d)}
                        disabled={future}
                        aria-pressed={checked}
                        aria-label={`${habit.name}, day ${dayNumber(d)}`}
                        title={`${habit.name} · ${d}`}
                        className={cn(
                          "grid h-[28px] w-[28px] shrink-0 place-items-center rounded-[9px] transition-all duration-150",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          future && "cursor-not-allowed opacity-35",
                          !future && "hover:scale-[1.14]",
                          today && !checked && "ring-1 ring-primary/55",
                        )}
                        style={
                          checked
                            ? { background: `hsl(${hue})`, color: "white" }
                            : {
                                background: missed
                                  ? "hsl(var(--muted))"
                                  : weekend
                                    ? "hsl(var(--muted) / 0.4)"
                                    : "hsl(var(--muted) / 0.65)",
                              }
                        }
                      >
                        {checked ? (
                          <Check className="size-[14px] animate-pop-in" strokeWidth={3.2} />
                        ) : missed ? (
                          <span className="block size-[3px] rounded-full bg-foreground/22" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
