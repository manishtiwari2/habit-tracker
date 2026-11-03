import { useMemo, useState } from "react";
import { Flame, Medal } from "lucide-react";
import type { Level, User } from "@/lib/types";
import { useApp, useCohortScores, useCohortWeekScores, useCurrentProfile } from "@/lib/store";
import { buildLeaderboard, currentChallengeWeek, weekRange, type LeaderRow } from "@/lib/scoring";
import { LEVELS, p30Date } from "@/lib/p30";
import { longDate } from "@/lib/date";
import { profileHref } from "@/lib/useRoute";
import { Avatar } from "@/components/common/Avatar";
import { cn } from "@/lib/utils";

/** "1".."4" is a challenge week; "season" is the whole 30 days. */
type View = string;
type Board = "all" | Level;

const BOARDS: Board[] = ["all", "starter", "standard", "athlete"];

/** Heights of the podium blocks for 1st, 2nd and 3rd place. */
const PODIUM_HEIGHT = [84, 58, 42];

function dayLabel(iso: string): string {
  // "2 Nov" style from the long "Sun, 2 November 2026".
  return longDate(iso).replace(/^[A-Za-z]+, /, "").replace(/ \d{4}$/, "");
}

function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
  render,
}: {
  items: T[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  render: (v: T) => string;
}) {
  return (
    <div className="no-scrollbar flex gap-5 overflow-x-auto border-b border-border" role="tablist" aria-label={label}>
      {items.map((v) => (
        <button
          key={v}
          role="tab"
          aria-selected={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "-mb-px shrink-0 whitespace-nowrap border-b-[3px] py-2.5 text-[13px] font-extrabold uppercase tracking-[0.04em] transition-colors focus-ring",
            value === v ? "border-primary text-foreground" : "border-transparent text-muted-foreground/70",
          )}
        >
          {render(v)}
        </button>
      ))}
    </div>
  );
}

export function Leaderboard() {
  const users = useApp((s) => s.data.users);
  const scores = useCohortScores();
  const me = useCurrentProfile();
  const currentWeek = useMemo(() => currentChallengeWeek(), []);
  const [view, setView] = useState<View>(String(currentWeek));
  const [board, setBoard] = useState<Board>("all");

  const weekly = view !== "season";
  const weekNumber = weekly ? Number(view) : currentWeek;
  const weekScores = useCohortWeekScores(weekNumber);
  const range = weekRange(weekNumber);
  // Past weeks stay open so you can see who won them; later weeks do not exist yet.
  const views = useMemo(
    () => [...Array.from({ length: currentWeek }, (_, i) => String(i + 1)), "season"],
    [currentWeek],
  );

  const byId = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const boardUsers = useMemo(
    () => (board === "all" ? users : users.filter((u) => u.level === board)),
    [users, board],
  );
  const rows = useMemo(
    () => buildLeaderboard(boardUsers, scores, weekly ? weekScores : undefined),
    [boardUsers, scores, weekly, weekScores],
  );

  const myIndex = rows.findIndex((r) => r.userId === me.id);
  const total = rows.length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <header>
        <span className="text-[11.5px] font-extrabold uppercase tracking-[0.16em] text-primary">
          {total} {total === 1 ? "player" : "players"}
        </span>
        <h1 className="mt-1.5 text-[34px] font-black uppercase leading-none tracking-tight">Leaderboard</h1>
        <p className="mt-2 text-[12px] text-muted-foreground">
          {weekly
            ? `Week ${weekNumber} · Days ${range.from}-${range.to} · ${dayLabel(p30Date(range.from))} → ${dayLabel(p30Date(range.to))} · scored on its own`
            : "All 30 days · points + badges"}
        </p>
      </header>

      <div className="space-y-0">
        <Tabs
          items={views}
          value={view}
          onChange={setView}
          label="Time range"
          render={(v) => (v === "season" ? "Season" : v === String(currentWeek) ? "This week" : `Week ${v}`)}
        />
        <Tabs
          items={BOARDS}
          value={board}
          onChange={setBoard}
          label="Leaderboard"
          render={(b) => (b === "all" ? "Overall" : LEVELS[b].label)}
        />
      </div>

      {total > 0 ? <Podium rows={rows.slice(0, 3)} byId={byId} /> : null}

      {/* Your standing */}
      <div className="flex items-center justify-between rounded-2xl border border-primary/40 bg-primary/5 px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar user={me} size={34} />
          <div>
            <div className="text-[13.5px] font-bold">{me.shortName}</div>
            <div className="text-[11.5px] text-muted-foreground">
              {myIndex >= 0 ? `Rank ${myIndex + 1} of ${total}` : "Not on this board"}
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[22px] font-black leading-none tnum">
            {myIndex >= 0 ? rows[myIndex].scoreValue : 0}
          </div>
          <div className="mt-0.5 text-[10.5px] font-extrabold uppercase tracking-wide text-muted-foreground">
            {weekly ? `week ${weekNumber}` : "points"}
          </div>
        </div>
      </div>

      {/* Ranking */}
      <div>
        {rows.map((r, i) => (
          <Row key={r.userId} row={r} user={byId.get(r.userId)} rank={i + 1} isMe={r.userId === me.id} weekly={weekly} />
        ))}
        {total === 0 ? (
          <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">No participants yet.</p>
        ) : null}
      </div>
    </div>
  );
}

/** Top three as blocks: 1st in the middle and tallest, in lime. */
function Podium({ rows, byId }: { rows: LeaderRow[]; byId: Map<string, User> }) {
  // Visual order is 2nd, 1st, 3rd; `place` is the real rank.
  const slots = [1, 0, 2].filter((i) => rows[i]).map((i) => ({ row: rows[i], place: i }));
  return (
    <div className="grid grid-cols-3 items-end gap-2" aria-label="Top three">
      {slots.map(({ row, place }) => {
        const user = byId.get(row.userId);
        const first = place === 0;
        return (
          <a
            key={row.userId}
            href={profileHref(row.userId)}
            className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl focus-ring"
          >
            {user ? <Avatar user={user} size={36} /> : null}
            <div className="max-w-full truncate text-[12.5px] font-extrabold">{user?.shortName ?? "Unknown"}</div>
            <div className="text-[20px] font-black leading-none tnum">{row.scoreValue}</div>
            <div
              style={{ height: PODIUM_HEIGHT[place] }}
              className={cn(
                "grid w-full place-items-start justify-items-center rounded-t-xl border border-b-0 pt-2 text-[22px] font-black",
                first ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-muted-foreground/60",
              )}
            >
              {place + 1}
            </div>
          </a>
        );
      })}
    </div>
  );
}

function Row({
  row,
  user,
  rank,
  isMe,
  weekly,
}: {
  row: LeaderRow;
  user: User | undefined;
  rank: number;
  isMe: boolean;
  weekly: boolean;
}) {
  const s = row.score;
  const level = user ? LEVELS[user.level] : undefined;
  return (
    <a
      href={profileHref(row.userId)}
      className={cn(
        "flex items-center gap-3 border-b border-border px-2.5 py-3 transition-colors hover:bg-accent/40 focus-ring",
        isMe && "rounded-2xl border border-primary bg-secondary",
      )}
    >
      <span className="w-6 shrink-0 text-center text-[13px] font-black text-muted-foreground/60 tnum">{rank}</span>

      {user ? <Avatar user={user} size={34} /> : null}

      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-extrabold">
          {user?.shortName ?? "Unknown"}
          {isMe ? <span className="text-primary"> · you</span> : null}
        </div>
        <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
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
        <div className="text-[20px] font-black leading-none tnum">{row.scoreValue}</div>
        <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          {weekly ? "wk" : "pts"}
        </div>
      </div>
    </a>
  );
}
