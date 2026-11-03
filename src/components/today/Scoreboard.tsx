import { useMemo } from "react";
import { ArrowRight, Flame } from "lucide-react";
import { useApp, useCohortScores, useCohortWeekScores, useCurrentProfile } from "@/lib/store";
import { STREAK_TIERS, buildLeaderboard, currentChallengeWeek, streakMultiplier } from "@/lib/scoring";
import { CHALLENGE_LENGTH, LEVELS, P30_START, p30DayNumber } from "@/lib/p30";
import { todayISO } from "@/lib/date";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Route } from "@/lib/useRoute";

/** Streak tiers from the lowest to the highest, e.g. 3, 7, 14. */
const TIERS_ASCENDING = [...STREAK_TIERS].reverse();

/**
 * The Arena scoreboard at the top of Today: where you stand this week, your
 * points, your streak and the multiplier it earns, and one tap to check in.
 */
export function Scoreboard({ navigate }: { navigate: (r: Route) => void }) {
  const users = useApp((s) => s.data.users);
  const scores = useCohortScores();
  const week = useMemo(() => currentChallengeWeek(), []);
  const weekScores = useCohortWeekScores(week);
  const me = useCurrentProfile();

  const view = useMemo(() => {
    const rows = buildLeaderboard(users, scores, weekScores);
    const index = rows.findIndex((r) => r.userId === me.id);
    const mine = scores[me.id];
    const streak = mine?.currentStreak ?? 0;
    return {
      rank: index >= 0 ? index + 1 : null,
      weekPoints: index >= 0 ? rows[index].scoreValue : 0,
      points: mine?.points ?? 0,
      players: users.length,
      streak,
      multiplier: streakMultiplier(streak),
      next: TIERS_ASCENDING.find((t) => t.minStreak > streak),
    };
  }, [users, scores, weekScores, me.id]);

  const today = todayISO();
  const day = p30DayNumber(today);
  const dayLabel =
    day != null ? `Day ${day} / ${CHALLENGE_LENGTH}` : today < P30_START ? "Starts 1 Nov" : "Challenge complete";

  return (
    <section aria-label="Your scoreboard" className="animate-fade-up space-y-3">
      <div className="rounded-3xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <span className="text-[11.5px] font-extrabold uppercase tracking-[0.16em] text-primary">
            {dayLabel} · {LEVELS[me.level].label}
          </span>
        </div>

        <div className="mt-3 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-muted-foreground">
          Your rank · week {week}
        </div>
        <div className="text-[88px] font-black leading-[0.9] tracking-[-0.06em] text-primary tnum">
          <span className="mr-0.5 text-[28px] tracking-normal text-muted-foreground">#</span>
          {view.rank ?? "–"}
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-4">
          {[
            { label: "Points", value: view.points },
            { label: "This week", value: view.weekPoints },
            { label: "Players", value: view.players },
          ].map((m) => (
            <div key={m.label}>
              <dd className="order-1 text-[22px] font-black leading-none tracking-tight tnum">{m.value}</dd>
              <dt className="mt-1 text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">{m.label}</dt>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3">
        <Flame className="size-7 shrink-0 text-[hsl(var(--accent-9))]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="text-[16px] font-extrabold">
            {view.streak}-day streak
            {view.multiplier > 1 ? <span className="text-primary"> · ×{view.multiplier}</span> : null}
          </div>
          <div className="text-[12.5px] text-muted-foreground">
            {view.next
              ? `×${view.next.multiplier} points at ${view.next.minStreak} days`
              : "Top multiplier unlocked"}
          </div>
        </div>
        <div className="flex gap-1" aria-hidden="true">
          {TIERS_ASCENDING.map((t) => (
            <i
              key={t.minStreak}
              className={cn(
                "h-2 w-[22px] rounded-[3px]",
                view.streak >= t.minStreak ? "bg-[hsl(var(--accent-9))]" : "bg-border",
              )}
            />
          ))}
        </div>
      </div>

      <Button
        className="h-[54px] w-full rounded-2xl text-[14px] font-black uppercase tracking-[0.06em]"
        onClick={() => navigate("challenge")}
      >
        Check in <ArrowRight />
      </Button>
    </section>
  );
}
