import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Flame, Heart, PartyPopper, Send, Sparkles, ThumbsUp } from "lucide-react";
import type { ReactionKind, User, UserId } from "@/lib/types";
import { useApp } from "@/lib/store";
import { USERS, USER_LIST } from "@/lib/seed";
import {
  completionSet,
  consistencyScore,
  currentStreak,
  dailySeries,
  daySummary,
  longestStreak,
  monthSummary,
  activeHabits,
  recentActivity,
} from "@/lib/stats";
import { dayNumber, lastNDays, relativeDay, todayISO } from "@/lib/date";
import { Card, CardContent, CardLabel, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/common/Avatar";
import { Meter } from "@/components/common/Meter";
import { ProgressRing } from "@/components/common/ProgressRing";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { useChartTheme } from "@/lib/useChartTheme";
import { cn, pct, timeAgo } from "@/lib/utils";

const REACTIONS: { kind: ReactionKind; icon: typeof Heart; label: string; text: string }[] = [
  { kind: "fire", icon: Flame, label: "Streak", text: "That streak is serious. Keep the chain unbroken." },
  { kind: "clap", icon: ThumbsUp, label: "Proud", text: "Really proud of how consistent you've been." },
  { kind: "heart", icon: Heart, label: "Support", text: "Rough day is fine. Tomorrow's grid is empty and yours." },
  { kind: "cheer", icon: Sparkles, label: "Cheer", text: "Go clear the board today. You've got this." },
];

function useUserSnapshot(userId: UserId) {
  const data = useApp((s) => s.data);
  const month = useApp((s) => s.month);

  return useMemo(() => {
    const today = todayISO();
    const mine = data.completions.filter((c) => c.userId === userId);
    const set = completionSet(mine);
    const habits = activeHabits(data, userId);

    return {
      day: daySummary(data, userId, today),
      month: monthSummary(data, userId, month),
      score: consistencyScore(data, userId),
      topStreak: habits.length ? Math.max(...habits.map((h) => currentStreak(h, set))) : 0,
      longest: habits.length ? Math.max(...habits.map((h) => longestStreak(h, mine))) : 0,
      activity: recentActivity(data, userId, 5),
      habitCount: habits.length,
    };
  }, [data, userId, month]);
}

function PersonCard({ user, mine }: { user: User; mine: boolean }) {
  const s = useUserSnapshot(user.id);
  const hue = `var(${user.accentVar})`;

  return (
    <Card className={cn("relative overflow-hidden", mine && "ring-1 ring-inset")}
      style={mine ? ({ "--tw-ring-color": `hsl(${hue} / 0.35)` } as React.CSSProperties) : undefined}
    >
      {/* A single hairline of the person's colour — enough to tell the two cards apart */}
      <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: `hsl(${hue})` }} />

      <CardContent className="space-y-5 pt-6">
        <div className="flex items-center gap-3">
          <Avatar user={user} size={44} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-[15px] font-semibold">{user.name}</span>
              <Badge variant={mine ? "primary" : "outline"}>{mine ? "You" : "Partner"}</Badge>
            </div>
            <p className="text-[12px] text-muted-foreground">{s.habitCount} active habits</p>
          </div>
          <ProgressRing value={s.day.pct} size={58} thickness={6} hue={hue}>
            <span className="text-[13px] font-bold tnum">{Math.round(s.day.pct * 100)}</span>
          </ProgressRing>
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <span className="text-[12.5px] text-muted-foreground">Today</span>
            <span className="text-[13px] font-semibold tnum">
              {s.day.done} / {s.day.total}
            </span>
          </div>
          <Meter value={s.day.pct} hue={hue} className="mt-1.5" />

          <div className="mt-3.5 flex items-baseline justify-between">
            <span className="text-[12.5px] text-muted-foreground">This month</span>
            <span className="text-[13px] font-semibold tnum">
              {pct(s.month.pct)} · {s.month.done}/{s.month.target}
            </span>
          </div>
          <Meter value={s.month.pct} hue={hue} className="mt-1.5" />
        </div>

        <div className="grid grid-cols-3 gap-2 border-t border-border pt-4">
          {[
            { label: "Streak", value: `${s.topStreak}d` },
            { label: "Longest", value: `${s.longest}d` },
            { label: "Score", value: s.score },
          ].map((x) => (
            <div key={x.label}>
              <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {x.label}
              </div>
              <div className="mt-1 text-[18px] font-bold leading-none tnum">{x.value}</div>
            </div>
          ))}
        </div>

        <div className="border-t border-border pt-4">
          <CardLabel>Recent activity</CardLabel>
          <ul className="mt-2.5 space-y-1.5">
            {s.activity.map((a, i) => (
              <li key={i} className="flex items-center gap-2 text-[12.5px]">
                <span aria-hidden="true">{a.habit.emoji}</span>
                <span className="min-w-0 flex-1 truncate">{a.habit.name}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {relativeDay(a.date)}
                </span>
              </li>
            ))}
            {s.activity.length === 0 ? (
              <li className="text-[12.5px] text-muted-foreground">Nothing logged yet.</li>
            ) : null}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

export function Together() {
  const data = useApp((s) => s.data);
  const currentUserId = useApp((s) => s.currentUserId);
  const encourage = useApp((s) => s.encourage);
  const t = useChartTheme();
  const [message, setMessage] = useState("");

  useEffect(() => {
    const unread = data.encouragements.some(
      (e) => e.toUserId === currentUserId && e.read === false,
    );
    if (unread) {
      data.encouragements.forEach((e) => {
        if (e.toUserId === currentUserId) e.read = true;
      });
    }
  }, [data.encouragements, currentUserId]);

  const me = USERS[currentUserId];
  const partner = USERS[currentUserId === "manish" ? "anuradha" : "manish"];

  const days = lastNDays(14);
  const series = useMemo(() => {
    const a = dailySeries(data, "manish", days);
    const b = dailySeries(data, "anuradha", days);
    return days.map((d, i) => ({
      label: String(dayNumber(d)),
      Manish: Math.round(a[i].pct * 100),
      Anuradha: Math.round(b[i].pct * 100),
    }));
  }, [data, days]);

  const feed = data.encouragements.slice(0, 8);

  // Milestones worth celebrating — 7/14/21/30 days, either partner.
  const milestones = useMemo(() => {
    const out: { user: User; habitName: string; days: number }[] = [];
    for (const u of USER_LIST) {
      const set = completionSet(data.completions.filter((c) => c.userId === u.id));
      for (const h of activeHabits(data, u.id)) {
        const streak = currentStreak(h, set);
        if ([7, 14, 21, 30, 50, 100].includes(streak)) {
          out.push({ user: u, habitName: h.name, days: streak });
        }
      }
    }
    return out.slice(0, 4);
  }, [data]);

  const send = (kind: ReactionKind, text: string) => {
    void encourage(partner.id, kind, text);
    setMessage("");
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <header>
        <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px]">Together</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Two people, same standard. Support first — the comparison is context, not a scoreboard.
        </p>
      </header>

      {milestones.length ? (
        <Card className="border-[hsl(var(--success)/0.3)] bg-[hsl(var(--success)/0.05)]">
          <CardContent className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <PartyPopper className="size-5 shrink-0 text-[hsl(var(--success))]" />
            {milestones.map((m, i) => (
              <span key={i} className="text-[13px]">
                <strong className="font-semibold">{m.user.shortName}</strong> hit{" "}
                <strong className="font-semibold tnum">{m.days} days</strong> on {m.habitName}
              </span>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <PersonCard user={me} mine />
        <PersonCard user={partner} mine={false} />
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Two series, so: legend present AND both lines directly labelled    */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardContent>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Side by side, last 14 days</CardTitle>
              <p className="mt-1 text-[12.5px] text-muted-foreground">
                Daily completion for each of you.
              </p>
            </div>
            <div className="flex items-center gap-4">
              {USER_LIST.map((u) => (
                <span key={u.id} className="flex items-center gap-1.5 text-[12px] font-medium">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ background: `hsl(var(${u.accentVar}))` }}
                    aria-hidden="true"
                  />
                  {u.shortName}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-5 h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 6, right: 12, bottom: 0, left: -18 }}>
                <CartesianGrid stroke={t.grid} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: t.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={6}
                />
                <YAxis
                  tick={{ fill: t.axis, fontSize: 11 }}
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
                <Line
                  type="monotone"
                  dataKey="Manish"
                  stroke={t["u-manish"]}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: t.card }}
                />
                <Line
                  type="monotone"
                  dataKey="Anuradha"
                  stroke={t["u-anuradha"]}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: t.card }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card>
          <CardContent>
            <CardTitle>Send {partner.shortName} something</CardTitle>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              A quick nudge, or write your own.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              {REACTIONS.map(({ kind, icon: Icon, label, text }) => (
                <Button
                  key={kind}
                  variant="outline"
                  size="sm"
                  className="justify-start"
                  onClick={() => send(kind, text)}
                >
                  <Icon /> {label}
                </Button>
              ))}
            </div>

            <div className="mt-3 flex gap-2">
              <Input
                value={message}
                placeholder={`Write to ${partner.shortName}…`}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && message.trim()) send("note", message.trim());
                }}
              />
              <Button
                size="icon"
                aria-label="Send"
                disabled={!message.trim()}
                onClick={() => message.trim() && send("note", message.trim())}
              >
                <Send />
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <CardTitle>Shared messages</CardTitle>
            <ul className="mt-4 space-y-3">
              {feed.map((e) => {
                const from = USERS[e.fromUserId];
                return (
                  <li key={e.id} className="flex gap-3">
                    <Avatar user={from} size={30} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-[13px] font-semibold">{from.shortName}</span>
                        <span className="text-[11px] text-muted-foreground">
                          → {USERS[e.toUserId].shortName} · {timeAgo(e.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                        {e.message}
                      </p>
                    </div>
                  </li>
                );
              })}
              {feed.length === 0 ? (
                <li className="py-8 text-center text-[13px] text-muted-foreground">
                  Nothing yet — send the first one.
                </li>
              ) : null}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
