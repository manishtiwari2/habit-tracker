import { useMemo } from "react";
import { Crown, Flame, Medal, Sparkles, Star, Trophy, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCurrentProfile, useMyScore } from "@/lib/store";
import { P30_BADGES, TOTAL_BADGE_COUNT, type BadgeCategory, type UserScore } from "@/lib/scoring";
import { MILESTONES, PILLARS, LEVELS, WEEK_ARC } from "@/lib/p30";
import { Card, CardContent, CardLabel, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressRing } from "@/components/common/ProgressRing";
import { cn } from "@/lib/utils";

const CATEGORY_ICON: Record<BadgeCategory, LucideIcon> = {
  streak: Zap,
  consistency: Flame,
  discipline: Sparkles,
  milestone: Trophy,
  grit: Medal,
};

/** Season-long point totals split by where they came from. */
function ledger(s: UserScore) {
  return s.days.reduce(
    (a, d) => ({
      wins: a.wins + d.breakdown.wins,
      nonNeg: a.nonNeg + d.breakdown.nonNeg,
      perfect: a.perfect + d.breakdown.perfect,
      streak: a.streak + d.breakdown.streak,
      milestone: a.milestone + d.breakdown.milestone,
      badge: a.badge + d.breakdown.badge,
    }),
    { wins: 0, nonNeg: 0, perfect: 0, streak: 0, milestone: 0, badge: 0 },
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card/40 px-4 py-3">
      <div className="text-[22px] font-bold leading-none tnum">{value}</div>
      <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
        {label}
      </div>
      {sub ? <div className="mt-0.5 text-[11px] text-muted-foreground">{sub}</div> : null}
    </div>
  );
}

export function Badges() {
  const me = useCurrentProfile();
  const score = useMyScore();
  const led = useMemo(() => ledger(score), [score]);
  const earned = new Map(score.badges.map((b) => [b.badge.id, b]));
  const accent = LEVELS[me.level].label;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Season header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Crown className="size-6" />
          </div>
          <div>
            <p className="text-[12.5px] font-medium text-muted-foreground">
              {me.shortName} · {accent}
            </p>
            <h1 className="text-[24px] font-bold leading-tight tracking-tight sm:text-[28px]">
              Your season
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-5">
          <div className="text-right">
            <div className="text-[30px] font-extrabold leading-none tnum">{score.points}</div>
            <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
              Total points
            </div>
          </div>
          <ProgressRing value={score.cleanDays / 30} size={62} thickness={7}>
            <div className="text-center leading-none">
              <div className="text-[16px] font-bold tnum">{score.cleanDays}</div>
              <div className="text-[8.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                clean
              </div>
            </div>
          </ProgressRing>
        </div>
      </header>

      {/* Primary stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Streak" value={`${score.currentStreak}d`} sub="alive now" />
        <Stat label="Best run" value={`${score.longestStreak}d`} sub="longest streak" />
        <Stat label="Clean" value={score.cleanDays} sub="all 5 wins" />
        <Stat label="Perfect" value={score.perfectDays} sub="+ every rule" />
        <Stat label="Bad days" value={score.badDays} sub="kept rolling" />
        <Stat label="Badges" value={`${earned.size}/${TOTAL_BADGE_COUNT}`} sub="unlocked" />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-5">
        {/* -------------------------------------------------------------- */}
        {/* Badge wall                                                      */}
        {/* -------------------------------------------------------------- */}
        <Card className="lg:col-span-3">
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <CardTitle>Badge wall</CardTitle>
              <Badge variant={earned.size ? "primary" : "outline"}>
                {earned.size}/{TOTAL_BADGE_COUNT}
              </Badge>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {P30_BADGES.map((def) => {
                const won = earned.get(def.id);
                const Icon = CATEGORY_ICON[def.category];
                return (
                  <div
                    key={def.id}
                    className={cn(
                      "flex items-start gap-3 rounded-2xl border p-3 transition-colors",
                      won
                        ? "border-[hsl(var(--success)/0.4)] bg-[hsl(var(--success)/0.06)]"
                        : "border-border bg-transparent",
                    )}
                  >
                    <div
                      className={cn(
                        "grid size-10 shrink-0 place-items-center rounded-xl text-[18px]",
                        won ? "bg-primary/15" : "bg-muted/50 grayscale",
                      )}
                      aria-hidden="true"
                    >
                      {won ? def.emoji : <Icon className="size-[18px] text-muted-foreground" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13.5px] font-semibold">{def.title}</span>
                        <span
                          className={cn(
                            "text-[11px] font-bold tnum",
                            won ? "text-[hsl(var(--success))]" : "text-muted-foreground",
                          )}
                        >
                          +{def.points}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">
                        {def.description}
                      </p>
                      {won ? (
                        <p className="mt-1 text-[11px] font-medium text-muted-foreground tnum">
                          Earned on Day {won.day}
                        </p>
                      ) : (
                        <p className="mt-1 text-[11px] font-medium text-muted-foreground/70">Locked</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* -------------------------------------------------------------- */}
        {/* Where the points came from                                      */}
        {/* -------------------------------------------------------------- */}
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardContent className="space-y-3">
              <CardTitle>Point ledger</CardTitle>
              <ul className="space-y-2 text-[13px]">
                <LedgerRow label="Daily Wins" value={led.wins} total={score.points} />
                <LedgerRow label="Non-negotiables" value={led.nonNeg} total={score.points} />
                <LedgerRow label="Perfect days" value={led.perfect} total={score.points} />
                <LedgerRow label="Streak multiplier" value={led.streak} total={score.points} />
                <LedgerRow label="Milestones" value={led.milestone} total={score.points} />
                <LedgerRow label="Badges" value={led.badge} total={score.points} />
              </ul>
              <div className="flex items-center justify-between border-t border-border pt-2.5 text-[13px] font-bold">
                <span>Total</span>
                <span className="tnum">{score.points}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <CardLabel>The 4-week arc</CardLabel>
              <div className="grid grid-cols-2 gap-2">
                {WEEK_ARC.map((w) => (
                  <div key={w.week} className="rounded-2xl border border-border p-3">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[12px] font-bold">Week {w.week}</span>
                      <span className="text-[13px] font-bold tnum">
                        {score.challengeWeekPoints[w.week] ?? 0}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-muted-foreground">{w.title}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* -------------------------------------------------------------- */}
      {/* Milestones                                                      */}
      {/* -------------------------------------------------------------- */}
      <Card>
        <CardContent className="space-y-3">
          <CardLabel>Milestones</CardLabel>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {MILESTONES.map((m) => {
              const d = score.days.find((x) => x.day === m.day);
              const hit = !!d?.clean;
              return (
                <div
                  key={m.day}
                  className={cn(
                    "rounded-2xl border p-3",
                    hit
                      ? "border-[hsl(var(--success)/0.4)] bg-[hsl(var(--success)/0.06)]"
                      : "border-border",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold tnum">Day {m.day}</span>
                    {hit ? <Star className="size-4 text-[hsl(var(--success))]" /> : null}
                  </div>
                  <p className="mt-0.5 text-[13px] font-semibold">{m.title}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted-foreground">{m.prompt}</p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* -------------------------------------------------------------- */}
      {/* Wins-per-pillar consistency                                     */}
      {/* -------------------------------------------------------------- */}
      <Card>
        <CardContent className="space-y-3">
          <CardTitle>Wins by pillar</CardTitle>
          <div className="grid gap-2 sm:grid-cols-5">
            {PILLARS.map((p) => {
              const hit = score.winsByPillar[p.id] ?? 0;
              return (
                <div key={p.id} className="rounded-2xl border border-border p-3 text-center">
                  <div className="text-[20px]" aria-hidden="true">{p.emoji}</div>
                  <div className="mt-1 text-[17px] font-bold tnum">{hit}</div>
                  <div className="text-[11px] font-medium text-muted-foreground">{p.label}</div>
                  <div className="text-[10px] text-muted-foreground/70">
                    of {Math.max(score.activeDays, 1)}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function LedgerRow({ label, value, total }: { label: string; value: number; total: number }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <li className="flex items-center gap-3">
      <span className="w-[120px] shrink-0 text-muted-foreground">{label}</span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </span>
      <span className="w-12 shrink-0 text-right font-semibold tnum">{value}</span>
    </li>
  );
}
