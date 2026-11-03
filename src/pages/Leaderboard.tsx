import { useMemo, useState } from "react";
import { Crown, Flame, Medal, Trophy } from "lucide-react";
import type { Level, User } from "@/lib/types";
import { useApp, useCohortScores, useCurrentProfile } from "@/lib/store";
import { buildLeaderboard, currentWeekKey, type LeaderRow } from "@/lib/scoring";
import { LEVELS } from "@/lib/p30";
import { fromISODate, toISODate, longDate } from "@/lib/date";
import { Avatar } from "@/components/common/Avatar";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Mode = "weekly" | "season";
type Board = "all" | Level;

const BOARDS: Board[] = ["all", "starter", "standard", "athlete"];

const MEDALS = ["🥇", "🥈", "🥉"];

/** The Sunday that closes the Mon–Sun week opening at `weekKey`. */
function weekEndISO(weekKey: string): string {
  const d = fromISODate(weekKey);
  d.setDate(d.getDate() + 6);
  return toISODate(d);
}

function dayLabel(iso: string): string {
  // "2 Nov" style from the long "Sun, 2 November 2026".
  return longDate(iso).replace(/^[A-Za-z]+, /, "").replace(/ \d{4}$/, "");
}

export function Leaderboard() {
  const users = useApp((s) => s.data.users);
  const scores = useCohortScores();
  const me = useCurrentProfile();
  const [mode, setMode] = useState<Mode>("weekly");
  const [board, setBoard] = useState<Board>("all");

  const byId = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const weekKey = useMemo(() => currentWeekKey(), []);
  const boardUsers = useMemo(
    () => (board === "all" ? users : users.filter((u) => u.level === board)),
    [users, board],
  );
  const rows = useMemo(
    () => buildLeaderboard(boardUsers, scores, mode === "weekly" ? weekKey : undefined),
    [boardUsers, scores, mode, weekKey],
  );

  const myIndex = rows.findIndex((r) => r.userId === me.id);
  const total = rows.length;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header + mode toggle */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Trophy className="size-6" />
          </div>
          <div>
            <p className="text-[12.5px] font-medium text-muted-foreground">
              Project 30 · {total} players
            </p>
            <h1 className="text-[24px] font-bold leading-tight tracking-tight sm:text-[28px]">
              Leaderboard
            </h1>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              {mode === "weekly"
                ? `${dayLabel(weekKey)} → ${dayLabel(weekEndISO(weekKey))} · resets Mon 00:00`
                : "All 30 days · points + badges"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-full bg-secondary p-1">
          {(["weekly", "season"] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={cn(
                "rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors focus-ring",
                mode === m ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              {m === "weekly" ? "This week" : "Season"}
            </button>
          ))}
        </div>
      </header>

      {/* Board: everyone, or one level */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Leaderboard">
        {BOARDS.map((b) => (
          <button
            key={b}
            role="tab"
            aria-selected={board === b}
            onClick={() => setBoard(b)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors focus-ring",
              board === b
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:bg-accent/50",
            )}
          >
            {b === "all" ? "Overall" : LEVELS[b].label}
          </button>
        ))}
      </div>

      {/* Your standing */}
      <div className="flex items-center justify-between rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar user={me} size={34} />
          <div>
            <div className="text-[13.5px] font-semibold">{me.shortName}</div>
            <div className="text-[11.5px] text-muted-foreground">
              {myIndex >= 0 ? `Rank ${myIndex + 1} of ${total}` : "Not on this board"}
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[20px] font-extrabold leading-none tnum">
            {myIndex >= 0 ? rows[myIndex].scoreValue : 0}
          </div>
          <div className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
            {mode === "weekly" ? "this week" : "points"}
          </div>
        </div>
      </div>

      {/* Ranking */}
      <Card>
        <CardContent className="space-y-1 p-2 sm:p-3">
          {rows.map((r, i) => (
            <Row
              key={r.userId}
              row={r}
              user={byId.get(r.userId)}
              rank={i + 1}
              isMe={r.userId === me.id}
              mode={mode}
            />
          ))}
          {total === 0 ? (
            <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">
              No participants yet.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

function Row({
  row,
  user,
  rank,
  isMe,
  mode,
}: {
  row: LeaderRow;
  user: User | undefined;
  rank: number;
  isMe: boolean;
  mode: Mode;
}) {
  const s = row.score;
  const level = user ? LEVELS[user.level] : undefined;
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors",
        isMe ? "bg-secondary" : "hover:bg-accent/50",
      )}
    >
      <div className="w-6 shrink-0 text-center">
        {rank <= 3 ? (
          <span className="text-[16px]" aria-label={`Rank ${rank}`}>
            {MEDALS[rank - 1]}
          </span>
        ) : (
          <span className="text-[13px] font-bold text-muted-foreground tnum">{rank}</span>
        )}
      </div>

      {user ? <Avatar user={user} size={30} /> : null}

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[13.5px] font-semibold">{user?.shortName ?? "Unknown"}</span>
          {rank === 1 ? <Crown className="size-3.5 text-primary" aria-hidden="true" /> : null}
        </div>
        <div className="flex items-center gap-2.5 text-[11.5px] text-muted-foreground">
          {level ? <span>{level.label}</span> : null}
          <span className="flex items-center gap-0.5">
            <Flame className="size-3" /> {s.currentStreak}d
          </span>
          <span className="flex items-center gap-0.5">
            <Medal className="size-3" /> {s.badges.length}
          </span>
        </div>
      </div>

      <div className="shrink-0 text-right">
        <div className="text-[15px] font-extrabold tnum">{row.scoreValue}</div>
        <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          {mode === "weekly" ? "wk" : "pts"}
        </div>
      </div>
    </div>
  );
}
