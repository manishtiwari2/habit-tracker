import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownRight, ArrowUpRight, Flame, Minus, Target, Trophy } from "lucide-react";
import { useApp } from "@/lib/store";
import {
  completionSet,
  consistencyScore,
  dailySeries,
  monthComparison,
  monthSummary,
  isScheduled,
} from "@/lib/stats";
import { dayNumber, lastNDays, monthShort, sameMonth, shiftMonth } from "@/lib/date";
import { categoryHue, categoryLabel } from "@/lib/categories";
import { Card, CardContent, CardLabel, CardTitle } from "@/components/ui/card";
import { StatTile } from "@/components/common/StatTile";
import { Meter } from "@/components/common/Meter";
import { Heatmap } from "@/components/charts/Heatmap";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { MonthSelector } from "@/components/tracker/MonthSelector";
import { useChartTheme, alpha } from "@/lib/useChartTheme";
import { pct } from "@/lib/utils";

export function Progress() {
  const data = useApp((s) => s.data);
  const currentUserId = useApp((s) => s.currentUserId);
  const month = useApp((s) => s.month);
  const setMonth = useApp((s) => s.setMonth);
  const t = useChartTheme();

  const view = useMemo(() => {
    const summary = monthSummary(data, currentUserId, month);
    const set = completionSet(data.completions.filter((c) => c.userId === currentUserId));

    const trend = dailySeries(data, currentUserId, lastNDays(30)).map((d) => ({
      label: String(dayNumber(d.date)),
      date: d.date,
      value: Math.round(d.pct * 100),
    }));

    const months = monthComparison(
      data,
      currentUserId,
      Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 4)),
    ).map((m) => ({
      key: m.key,
      label: monthShort(m.key),
      value: Math.round(m.pct * 100),
      current: sameMonth(m.key, month),
    }));

    const weeks = summary.weeks.map((w) => ({
      label: `W${w.band}`,
      value: Math.round(w.pct * 100),
      detail: `${w.done}/${w.target}`,
    }));

    const ranked = [...summary.perHabit].sort((a, b) => b.rate - a.rate);

    // Trend direction: last 10 days against the 10 before.
    const recent = trend.slice(-10);
    const prior = trend.slice(-20, -10);
    const avg = (xs: typeof trend) =>
      xs.length ? xs.reduce((a, x) => a + x.value, 0) / xs.length : 0;
    const delta = Math.round(avg(recent) - avg(prior));

    const dayPct = (iso: string) => {
      const scheduled = summary.perHabit.map((s) => s.habit).filter((h) => isScheduled(h, iso));
      if (!scheduled.length) return 0;
      return scheduled.filter((h) => set.has(`${h.id}|${iso}`)).length / scheduled.length;
    };

    return {
      summary,
      trend,
      months,
      weeks,
      ranked,
      delta,
      dayPct,
      score: consistencyScore(data, currentUserId),
      longest: summary.perHabit.reduce((a, s) => Math.max(a, s.longestStreak), 0),
      topStreak: summary.perHabit.reduce((a, s) => Math.max(a, s.currentStreak), 0),
    };
  }, [data, currentUserId, month]);

  const { summary, trend, months, weeks, ranked, delta, score, longest, topStreak } = view;
  const best = ranked.slice(0, 3);
  const worst = [...ranked].reverse().slice(0, 3);

  const axis = { fill: t["axis"], fontSize: 11 };
  const TrendIcon = delta > 1 ? ArrowUpRight : delta < -1 ? ArrowDownRight : Minus;

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px]">Progress</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Where consistency is holding, and where it isn't.
          </p>
        </div>
        <MonthSelector month={month} onChange={setMonth} />
      </header>

      {/* ---------------------------------------------------------------- */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile
          icon={TrendIcon}
          label="Consistency"
          value={score}
          sub={
            delta === 0
              ? "Flat vs prior 10 days"
              : `${delta > 0 ? "+" : ""}${delta} pts vs prior 10 days`
          }
          hue="158 58% 42%"
        />
        <StatTile
          icon={Flame}
          label="Current streak"
          value={`${topStreak}d`}
          sub="Best active run"
          hue="24 90% 55%"
        />
        <StatTile icon={Trophy} label="Longest streak" value={`${longest}d`} sub="All-time" hue="38 88% 50%" />
        <StatTile
          icon={Target}
          label="Month completion"
          value={pct(summary.pct)}
          sub={`${summary.done} / ${summary.target} checks`}
          hue="248 64% 56%"
        />
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Consistency trend — one series, so no legend; the title names it   */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardContent>
          <CardTitle>Daily completion, last 30 days</CardTitle>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            Share of that day's scheduled habits completed.
          </p>

          <div className="mt-5 h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
                <defs>
                  <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={t.primary} stopOpacity={0.28} />
                    <stop offset="100%" stopColor={t.primary} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={t.grid} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={axis}
                  tickLine={false}
                  axisLine={false}
                  interval={4}
                  minTickGap={8}
                />
                <YAxis
                  tick={axis}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, 100]}
                  ticks={[0, 50, 100]}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  cursor={{ stroke: t.axis, strokeDasharray: "3 3" }}
                  content={<ChartTooltip formatter={(v) => `${v}%`} />}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  name="Completion"
                  stroke={t.primary}
                  strokeWidth={2}
                  fill="url(#trendFill)"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: t.card }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardContent>
            <CardTitle>Weekly consistency</CardTitle>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              Weeks run 1–7, 8–14, 15–21, 22–28, 29–end, as in the tracker.
            </p>
            <div className="mt-5 h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeks} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                  <CartesianGrid stroke={t.grid} vertical={false} />
                  <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
                  <YAxis
                    tick={axis}
                    tickLine={false}
                    axisLine={false}
                    domain={[0, 100]}
                    ticks={[0, 50, 100]}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    cursor={{ fill: alpha(t.primary, 0.07) }}
                    content={<ChartTooltip formatter={(v) => `${v}%`} />}
                  />
                  <Bar dataKey="value" name="Completion" fill={t.primary} radius={[4, 4, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <CardTitle>Month over month</CardTitle>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              The month you're viewing is filled; the rest are context.
            </p>
            <div className="mt-5 h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={months} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                  <CartesianGrid stroke={t.grid} vertical={false} />
                  <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
                  <YAxis
                    tick={axis}
                    tickLine={false}
                    axisLine={false}
                    domain={[0, 100]}
                    ticks={[0, 50, 100]}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    cursor={{ fill: alpha(t.primary, 0.07) }}
                    content={<ChartTooltip formatter={(v) => `${v}%`} />}
                  />
                  <Bar dataKey="value" name="Completion" radius={[4, 4, 0, 0]} maxBarSize={44}>
                    {months.map((m) => (
                      <Cell
                        key={m.label}
                        fill={m.current ? t.primary : alpha(t.primary, 0.3)}
                        cursor="pointer"
                        onClick={() => setMonth(m.key)}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ---------------------------------------------------------------- */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Card>
          <CardContent>
            <CardTitle>Habit-wise completion</CardTitle>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              This month, ranked. Each bar is labelled, so colour is never the only cue.
            </p>
            <div className="mt-5 space-y-3">
              {ranked.map(({ habit, rate, done, target, currentStreak }) => {
                const hue = categoryHue(habit.category);
                return (
                  <div key={habit.id}>
                    <div className="mb-1.5 flex items-center gap-2">
                      <span className="text-[13px]" aria-hidden="true">
                        {habit.emoji}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                        {habit.name}
                      </span>
                      {currentStreak >= 7 ? (
                        <span className="flex items-center gap-0.5 text-[11px] font-semibold text-orange-500">
                          <Flame className="size-3" />
                          {currentStreak}
                        </span>
                      ) : null}
                      <span className="shrink-0 text-[12.5px] font-semibold tnum">{pct(rate)}</span>
                      <span className="w-[52px] shrink-0 text-right text-[11px] text-muted-foreground tnum">
                        {done}/{target}
                      </span>
                    </div>
                    <Meter value={rate} hue={hue} height={7} />
                  </div>
                );
              })}
              {ranked.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No habits to analyse yet.
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardContent>
              <CardTitle>Monthly heatmap</CardTitle>
              <p className="mt-1 text-[12.5px] text-muted-foreground">
                Darker means more of that day's habits were completed.
              </p>
              <div className="mt-5">
                <Heatmap month={month} valueOf={view.dayPct} />
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <Card>
              <CardContent>
                <CardLabel>Holding strong</CardLabel>
                <ul className="mt-3 space-y-2.5">
                  {best.map((s) => (
                    <li key={s.habit.id} className="flex items-center gap-2.5">
                      <span aria-hidden="true">{s.habit.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{s.habit.name}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {categoryLabel(s.habit.category)}
                        </span>
                      </span>
                      <span className="text-[13px] font-semibold text-[hsl(var(--success))] tnum">
                        {pct(s.rate)}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <CardLabel>Needs attention</CardLabel>
                <ul className="mt-3 space-y-2.5">
                  {worst.map((s) => (
                    <li key={s.habit.id} className="flex items-center gap-2.5">
                      <span aria-hidden="true">{s.habit.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{s.habit.name}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {s.target - s.done} missed so far
                        </span>
                      </span>
                      <span className="text-[13px] font-semibold text-muted-foreground tnum">
                        {pct(s.rate)}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
