import { useMemo } from "react";
import {
  ArrowRight,
  CalendarCheck,
  CheckCheck,
  Flame,
  Quote,
  RotateCcw,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { useApp, useBuddy, useCurrentProfile } from "@/lib/store";
import {
  consistencyScore,
  currentStreak,
  completionSet,
  daySummary,
  longestStreak,
  monthSummary,
  activeHabits,
} from "@/lib/stats";
import { longDate, monthKeyOf, todayISO, weekBandOf } from "@/lib/date";
import { greeting, quoteOfDay } from "@/lib/quotes";
import { Card, CardContent, CardLabel } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatTile } from "@/components/common/StatTile";
import { ProgressRing } from "@/components/common/ProgressRing";
import { Meter } from "@/components/common/Meter";
import { Avatar } from "@/components/common/Avatar";
import { HabitCheckRow } from "@/components/today/HabitCheckRow";
import { TodayTasksCard } from "@/components/today/TodayTasksCard";
import { Scoreboard } from "@/components/today/Scoreboard";
import type { Route } from "@/lib/useRoute";
import { pct } from "@/lib/utils";

export function Today({ navigate }: { navigate: (r: Route) => void }) {
  const data = useApp((s) => s.data);
  const currentUserId = useApp((s) => s.currentUserId);
  const toggle = useApp((s) => s.toggle);
  const setDay = useApp((s) => s.setDay);
  const me = useCurrentProfile();
  const buddy = useBuddy();

  const today = todayISO();
  const month = monthKeyOf(today);

  const view = useMemo(() => {
    const day = daySummary(data, currentUserId, today);
    const summary = monthSummary(data, currentUserId, month);
    const mine = data.completions.filter((c) => c.userId === currentUserId);
    const set = completionSet(mine);
    const habits = activeHabits(data, currentUserId);

    const streaks = habits.map((h) => currentStreak(h, set));
    const best = habits.length
      ? Math.max(...habits.map((h) => longestStreak(h, mine)))
      : 0;

    const band = weekBandOf(today);
    const week = summary.weeks.find((w) => w.band === band);

    const partnerDay = buddy ? daySummary(data, buddy.id, today) : null;
    const partnerMonth = buddy ? monthSummary(data, buddy.id, month) : null;

    return {
      day,
      summary,
      set,
      habits,
      streakByHabit: new Map(habits.map((h, i) => [h.id, streaks[i]])),
      topStreak: streaks.length ? Math.max(...streaks) : 0,
      longest: best,
      week,
      band,
      score: consistencyScore(data, currentUserId),
      partnerDay,
      partnerMonth,
    };
  }, [data, currentUserId, today, month, buddy?.id]);

  const { day, summary, habits, streakByHabit, topStreak, longest, week, band, score } = view;
  const quote = quoteOfDay(today);
  const allDone = day.total > 0 && day.done === day.total;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* ---------------------------------------------------------------- */}
      {/* Greeting                                                          */}
      {/* ---------------------------------------------------------------- */}
      <header className="animate-fade-up">
        <p className="text-[12.5px] font-medium text-muted-foreground">{longDate(today)}</p>
        <h1 className="mt-1 text-[26px] font-black uppercase leading-tight tracking-tight sm:text-[32px]">
          {greeting(me.shortName)}
        </h1>
      </header>

      <Scoreboard navigate={navigate} />

      {/* ---------------------------------------------------------------- */}
      {/* Hero: the ring answers "where am I", the list is what you act on   */}
      {/* ---------------------------------------------------------------- */}
      <div className="grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="animate-fade-up">
          <CardContent className="flex flex-col items-center py-7">
            <ProgressRing
              value={day.pct}
              size={166}
              hue={allDone ? "var(--success)" : undefined}
            >
              <div className="text-center">
                <div className="text-[38px] font-bold leading-none tnum">{day.done}</div>
                <div className="mt-1 text-[13px] font-medium text-muted-foreground tnum">
                  of {day.total} today
                </div>
              </div>
            </ProgressRing>

            <div className="mt-5 flex items-center gap-2">
              <span className="text-[13px] font-semibold tnum">{pct(day.pct)} done</span>
              {allDone ? (
                <span className="rounded-full bg-[hsl(var(--success)/0.14)] px-2 py-0.5 text-[11px] font-semibold text-[hsl(var(--success))]">
                  Perfect day
                </span>
              ) : (
                <span className="text-[13px] text-muted-foreground tnum">
                  · {day.total - day.done} left
                </span>
              )}
            </div>

            <div className="mt-5 grid w-full grid-cols-2 gap-2">
              <Button
                variant={allDone ? "outline" : "success"}
                onClick={() => setDay(day.remainingHabits.map((h) => h.id), today, true)}
                disabled={allDone}
              >
                <CheckCheck /> Check all
              </Button>
              <Button
                variant="outline"
                onClick={() => setDay(day.doneHabits.map((h) => h.id), today, false)}
                disabled={day.done === 0}
              >
                <RotateCcw /> Reset
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="animate-fade-up">
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <CardLabel>Today's habits</CardLabel>
              <button
                onClick={() => navigate("tracker")}
                className="flex items-center gap-1 text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-ring rounded"
              >
                Monthly view <ArrowRight className="size-3.5" />
              </button>
            </div>

            {habits.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center">
                <p className="text-sm text-muted-foreground">No active habits yet.</p>
                <Button size="sm" className="mt-3" onClick={() => navigate("habits")}>
                  Add your first habit
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {habits.map((h) => (
                  <HabitCheckRow
                    key={h.id}
                    habit={h}
                    done={view.set.has(`${h.id}|${today}`)}
                    streak={streakByHabit.get(h.id) ?? 0}
                    onToggle={() => toggle(h.id, today)}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Today's Dynamic Tasks & To-Dos                                    */}
      {/* ---------------------------------------------------------------- */}
      <TodayTasksCard userId={currentUserId} />

      {/* ---------------------------------------------------------------- */}
      {/* Numbers                                                           */}
      {/* ---------------------------------------------------------------- */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatTile
          icon={Flame}
          label="Current streak"
          value={<>{topStreak}<span className="ml-1 text-base font-semibold text-muted-foreground">d</span></>}
          sub="Best active run"
          hue="24 90% 55%"
        />
        <StatTile
          icon={Trophy}
          label="Longest streak"
          value={<>{longest}<span className="ml-1 text-base font-semibold text-muted-foreground">d</span></>}
          sub="All-time record"
          hue="38 88% 50%"
        />
        <StatTile
          icon={CalendarCheck}
          label={`Week ${band}`}
          value={pct(week?.pct ?? 0)}
          sub={`${week?.done ?? 0} / ${week?.target ?? 0} checks`}
          hue="212 78% 54%"
        />
        <StatTile
          icon={Target}
          label="This month"
          value={pct(summary.pct)}
          sub={`${summary.done} / ${summary.target} checks`}
          hue="252 72% 60%"
        />
        <StatTile
          icon={TrendingUp}
          label="Consistency"
          value={score}
          sub="Weighted, last 30 days"
          hue="158 58% 42%"
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Quote + partner glance                                            */}
      {/* ---------------------------------------------------------------- */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardContent className="flex gap-4">
            <Quote className="size-5 shrink-0 text-primary/60" />
            <div>
              <p className="text-[15px] font-medium leading-relaxed">{quote.text}</p>
              <p className="mt-2 text-[12.5px] text-muted-foreground">— {quote.author}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3.5">
            {buddy && view.partnerDay && view.partnerMonth ? (
              <>
                <CardLabel>How {buddy.shortName} is doing</CardLabel>

                <div className="flex items-center gap-3">
                  <Avatar user={buddy} size={38} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13.5px] font-medium">Today</span>
                      <span className="text-[13px] font-semibold tnum">
                        {view.partnerDay.done}/{view.partnerDay.total}
                      </span>
                    </div>
                    <Meter
                      value={view.partnerDay.pct}
                      hue={`var(${buddy.accentVar})`}
                      className="mt-1.5"
                    />
                  </div>
                </div>

                <div className="flex items-baseline justify-between border-t border-border pt-3 text-[13px]">
                  <span className="text-muted-foreground">This month</span>
                  <span className="font-semibold tnum">{pct(view.partnerMonth.pct)}</span>
                </div>

                <Button variant="secondary" size="sm" className="w-full" onClick={() => navigate("together")}>
                  Open accountability <ArrowRight />
                </Button>
              </>
            ) : (
              <>
                <CardLabel>Your P30 buddy</CardLabel>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  Pair up with one person in the group and text each other once a day. It's harder
                  to quit when someone's waiting on your message.
                </p>
                <Button variant="secondary" size="sm" className="w-full" onClick={() => navigate("together")}>
                  Find a buddy <ArrowRight />
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
