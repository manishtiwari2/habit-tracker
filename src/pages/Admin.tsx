import { useMemo, useState } from "react";
import { Lock, ShieldCheck, Trash2 } from "lucide-react";
import type { Level, Role, User, UserId } from "@/lib/types";
import { useApp, useCohortScores, useCurrentProfile, useIsAdmin } from "@/lib/store";
import type { UserScore } from "@/lib/scoring";
import { LEVEL_ORDER, LEVELS } from "@/lib/p30";
import { todayISO } from "@/lib/date";
import { Card, CardContent, CardLabel, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/common/Avatar";
import { cn, timeAgo } from "@/lib/utils";

const selectClass =
  "h-9 w-full min-w-[110px] rounded-lg border border-input bg-background px-2 text-[13px] focus-ring";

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

/** Level / role / buddy for one participant, written back through adminSetUser. */
function ParticipantRow({
  user,
  score,
  roster,
  isSelf,
  busy,
  onPatch,
}: {
  user: User;
  score?: UserScore;
  roster: User[];
  isSelf: boolean;
  busy: boolean;
  onPatch: (patch: Partial<User>) => void;
}) {
  const others = roster.filter((u) => u.id !== user.id);

  return (
    <tr className={cn("border-t border-border align-middle", busy && "opacity-50")}>
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <Avatar user={user} size={32} />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold">
              {user.name}
              {isSelf ? <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">(you)</span> : null}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">
              {user.email || `joined ${timeAgo(user.joinedAt)}`}
            </div>
          </div>
        </div>
      </td>

      <td className="px-3 py-2.5 tnum text-[13px]">
        <div className="font-semibold">{score?.points ?? 0}</div>
        <div className="text-[11px] text-muted-foreground">🔥 {score?.currentStreak ?? 0}d · 🎖 {score?.badges.length ?? 0}</div>
      </td>

      <td className="px-3 py-2.5">
        <select
          value={user.level}
          onChange={(e) => onPatch({ level: e.target.value as Level })}
          className={selectClass}
          aria-label={`Level for ${user.name}`}
        >
          {LEVEL_ORDER.map((l) => (
            <option key={l} value={l}>
              {LEVELS[l].label}
            </option>
          ))}
        </select>
      </td>

      <td className="px-3 py-2.5">
        {/* Demoting yourself would hide this page and leave nobody to undo it. */}
        <select
          value={user.role}
          disabled={isSelf}
          onChange={(e) => onPatch({ role: e.target.value as Role })}
          className={cn(selectClass, isSelf && "cursor-not-allowed opacity-60")}
          aria-label={`Role for ${user.name}`}
        >
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </select>
      </td>

      <td className="px-3 py-2.5">
        <select
          value={user.buddyId ?? ""}
          onChange={(e) => onPatch({ buddyId: (e.target.value || null) as UserId | null })}
          className={selectClass}
          aria-label={`Buddy for ${user.name}`}
        >
          <option value="">Unassigned</option>
          {others.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </td>
    </tr>
  );
}

function ParticipantsCard() {
  const users = useApp((s) => s.data.users);
  const adminSetUser = useApp((s) => s.adminSetUser);
  const scores = useCohortScores();
  const me = useCurrentProfile();
  const [busyId, setBusyId] = useState<UserId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...users].sort((a, b) => (scores[b.id]?.points ?? 0) - (scores[a.id]?.points ?? 0)),
    [users, scores],
  );

  const patch = async (user: User, changes: Partial<User>) => {
    setBusyId(user.id);
    setError(null);
    try {
      await adminSetUser(user.id, changes);
    } catch {
      setError("That change was rejected by the database and has been reverted.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Participants</CardTitle>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              Changes save as soon as you pick. Role changes need admin rights in the database too.
            </p>
          </div>
          <Badge variant="outline">{users.length}</Badge>
        </div>

        {error ? (
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive">
            {error}
          </div>
        ) : null}

        <div className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                <th className="px-3 py-2">Participant</th>
                <th className="px-3 py-2">Season</th>
                <th className="px-3 py-2">Level</th>
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2">Buddy</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((u) => (
                <ParticipantRow
                  key={u.id}
                  user={u}
                  score={scores[u.id]}
                  roster={users}
                  isSelf={u.id === me.id}
                  busy={busyId === u.id}
                  onPatch={(changes) => void patch(u, changes)}
                />
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function FeedModerationCard() {
  const encouragements = useApp((s) => s.data.encouragements);
  const users = useApp((s) => s.data.users);
  const removeCheer = useApp((s) => s.removeCheer);
  const [failed, setFailed] = useState<string | null>(null);

  const byId = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const posts = useMemo(
    () =>
      [...encouragements]
        .filter((e) => e.toUserId === null)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [encouragements],
  );

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <CardTitle>Feed moderation</CardTitle>
          <Badge variant="outline">{posts.length}</Badge>
        </div>

        {failed ? (
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive">
            {failed}
          </div>
        ) : null}

        <ul className="space-y-2">
          {posts.map((e) => {
            const from = byId.get(e.fromUserId);
            return (
              <li key={e.id} className="flex items-start gap-3 rounded-xl border border-border px-3 py-2">
                {from ? <Avatar user={from} size={28} /> : null}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[13px] font-semibold">{from?.shortName ?? "Unknown"}</span>
                    <span className="text-[11px] text-muted-foreground">{timeAgo(e.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[13px]">{e.message}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Delete post by ${from?.shortName ?? "participant"}`}
                  onClick={() =>
                    void removeCheer(e.id).catch(() => setFailed("Could not delete that post — the database rejected it."))
                  }
                >
                  <Trash2 />
                </Button>
              </li>
            );
          })}
          {posts.length === 0 ? (
            <li className="py-6 text-center text-[13px] text-muted-foreground">The group feed is empty.</li>
          ) : null}
        </ul>
      </CardContent>
    </Card>
  );
}

export function Admin() {
  const isAdmin = useIsAdmin();
  const users = useApp((s) => s.data.users);
  const checkIns = useApp((s) => s.data.checkIns) || [];
  const scores = useCohortScores();

  const stats = useMemo(() => {
    const today = todayISO();
    const scored = users.map((u) => scores[u.id]).filter(Boolean);
    const points = scored.reduce((sum, s) => sum + s!.points, 0);
    return {
      participants: users.length,
      checkedInToday: new Set(checkIns.filter((c) => c.date === today).map((c) => c.userId)).size,
      admins: users.filter((u) => u.role === "admin").length,
      paired: users.filter((u) => u.buddyId).length,
      avgPoints: users.length ? Math.round(points / users.length) : 0,
      cleanDays: scored.reduce((sum, s) => sum + s!.cleanDays, 0),
    };
  }, [users, scores, checkIns]);

  if (!isAdmin) {
    return (
      <Card className="mx-auto max-w-md">
        <CardContent className="space-y-3 py-8 text-center">
          <div className="mx-auto grid size-11 place-items-center rounded-2xl bg-secondary">
            <Lock className="size-5" />
          </div>
          <CardTitle>Admins only</CardTitle>
          <p className="text-[13px] text-muted-foreground">
            This screen is for cohort organisers. Ask an existing admin to promote you.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="flex items-center gap-3">
        <div className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground">
          <ShieldCheck className="size-5" />
        </div>
        <div>
          <h1 className="text-[24px] font-bold leading-tight tracking-tight sm:text-[28px]">Cohort admin</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Set levels, hand out admin, assign buddies and keep the feed civil.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Participants" value={stats.participants} />
        <Stat label="Checked in today" value={stats.checkedInToday} sub={`of ${stats.participants}`} />
        <Stat label="Admins" value={stats.admins} />
        <Stat label="Buddies assigned" value={stats.paired} />
        <Stat label="Avg points" value={stats.avgPoints} />
        <Stat label="Clean days" value={stats.cleanDays} sub="cohort total" />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <ParticipantsCard />
        <FeedModerationCard />
      </div>

      <CardLabel>
        Admin writes go through the same row-level-security policies as everyone else, so a rejected change
        reverts on screen instead of half-applying.
      </CardLabel>
    </div>
  );
}
