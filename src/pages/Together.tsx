import { useMemo, useState } from "react";
import { Link2, Send, Sparkles, Users2 } from "lucide-react";
import type { ReactionKind, User, UserId } from "@/lib/types";
import { useApp, useCurrentProfile, useBuddy } from "@/lib/store";
import { scoreUser } from "@/lib/scoring";
import { LEVELS } from "@/lib/p30";
import { Card, CardContent, CardLabel, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/common/Avatar";
import { cn, timeAgo } from "@/lib/utils";

const KIND_META: Record<ReactionKind, { emoji: string; label: string; canned: string }> = {
  cheer: { emoji: "✨", label: "Cheer", canned: "Go close out today. You've got this." },
  fire: { emoji: "🔥", label: "Streak", canned: "That streak is serious. Keep the chain unbroken." },
  clap: { emoji: "👏", label: "Proud", canned: "Really proud of how consistent you've been." },
  heart: { emoji: "❤️", label: "Support", canned: "A bad day is fine. Tomorrow's grid is empty and yours." },
  note: { emoji: "💬", label: "Note", canned: "" },
};

const QUICK: ReactionKind[] = ["cheer", "fire", "clap", "heart"];

/** One participant's compact P30 stat trio for side-by-side comparison. */
function StatPair({ me, buddy }: { me: User; buddy: User }) {
  const checkIns = useApp((s) => s.data.checkIns) || [];
  const mine = useMemo(() => scoreUser(me.id, checkIns), [me.id, checkIns]);
  const theirs = useMemo(() => scoreUser(buddy.id, checkIns), [buddy.id, checkIns]);

  const rows: { label: string; a: number | string; b: number | string }[] = [
    { label: "Points", a: mine.points, b: theirs.points },
    { label: "Streak", a: `${mine.currentStreak}d`, b: `${theirs.currentStreak}d` },
    { label: "Clean days", a: mine.cleanDays, b: theirs.cleanDays },
    { label: "Badges", a: mine.badges.length, b: theirs.badges.length },
  ];

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-border">
      {rows.map((r, i) => (
        <div
          key={r.label}
          className={cn(
            "grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 text-[13px]",
            i % 2 === 0 ? "bg-card/40" : "",
          )}
        >
          <span className={cn("text-right font-bold tnum", Number(r.a) >= Number(r.b) ? "text-foreground" : "text-muted-foreground")}>
            {r.a}
          </span>
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {r.label}
          </span>
          <span className={cn("font-bold tnum", Number(r.b) >= Number(r.a) ? "text-foreground" : "text-muted-foreground")}>
            {r.b}
          </span>
        </div>
      ))}
    </div>
  );
}

function BuddyCard() {
  const users = useApp((s) => s.data.users);
  const setBuddy = useApp((s) => s.setBuddy);
  const me = useCurrentProfile();
  const buddy = useBuddy();
  const [pick, setPick] = useState("");

  const others = users.filter((u) => u.id !== me.id);
  // People who nominated you as their buddy — a mutual match lights up the pair.
  const nominators = users.filter((u) => u.buddyId === me.id && u.id !== me.id);

  if (buddy) {
    return (
      <Card>
        <CardContent className="space-y-1">
          <div className="flex items-center justify-between gap-3">
            <CardTitle>Your buddy</CardTitle>
            <div className="flex items-center gap-2">
              {nominators.some((n) => n.id === buddy.id) ? (
                <Badge variant="success">Mutual</Badge>
              ) : (
                <Badge variant="outline">One-way</Badge>
              )}
              <Button variant="ghost" size="sm" onClick={() => void setBuddy(null)}>
                Unpair
              </Button>
            </div>
          </div>

          <div className="mt-1 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Avatar user={me} size={38} />
              <span className="text-[13px] font-semibold">{me.shortName}</span>
            </div>
            <Link2 className="size-4 shrink-0 text-muted-foreground" />
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold">{buddy.shortName}</span>
              <Avatar user={buddy} size={38} />
            </div>
          </div>

          <StatPair me={me} buddy={buddy} />

          <p className="pt-1 text-[12px] text-muted-foreground">
            Levels — you {LEVELS[me.level].label}, {buddy.shortName} {LEVELS[buddy.level].label}.
            Switch buddy any time from the roster below.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-4">
        <div>
          <CardTitle>Choose your buddy</CardTitle>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            Pair with one other participant to track each other side by side and swap nudges.
          </p>
        </div>

        <div className="flex gap-2">
          <select
            value={pick}
            onChange={(e) => setPick(e.target.value)}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm focus-ring"
          >
            <option value="">Select a participant…</option>
            {others.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} · {LEVELS[u.level].label}
              </option>
            ))}
          </select>
          <Button disabled={!pick} onClick={() => pick && void setBuddy(pick as UserId)}>
            Pair
          </Button>
        </div>

        {nominators.length ? (
          <div>
            <CardLabel>Paired with you</CardLabel>
            <div className="mt-2 flex flex-wrap gap-2">
              {nominators.map((u) => (
                <button
                  key={u.id}
                  onClick={() => void setBuddy(u.id)}
                  className="flex items-center gap-1.5 rounded-full border border-border px-2 py-1 text-[12px] font-medium transition-colors hover:bg-accent focus-ring"
                >
                  <Avatar user={u} size={20} /> {u.shortName}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function CheerComposer() {
  const encourage = useApp((s) => s.encourage);
  const [text, setText] = useState("");

  const post = (kind: ReactionKind, message: string) => {
    if (!message.trim()) return;
    void encourage(null, kind, message.trim()); // null → broadcast to the group feed
    setText("");
  };

  return (
    <Card>
      <CardContent className="space-y-3">
        <CardTitle>Send a cheer to the group</CardTitle>
        <div className="grid grid-cols-2 gap-2">
          {QUICK.map((kind) => (
            <Button
              key={kind}
              variant="outline"
              size="sm"
              className="justify-start"
              onClick={() => post(kind, KIND_META[kind].canned)}
            >
              {KIND_META[kind].emoji} {KIND_META[kind].label}
            </Button>
          ))}
        </div>
        <div className="flex gap-2">
          <Input
            value={text}
            placeholder="Say something to the cohort…"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && post("note", text)}
          />
          <Button size="icon" aria-label="Post" disabled={!text.trim()} onClick={() => post("note", text)}>
            <Send />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function GroupFeed({ users }: { users: User[] }) {
  const encouragements = useApp((s) => s.data.encouragements);
  const me = useCurrentProfile();
  const byId = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const feed = useMemo(
    () => encouragements.filter((e) => e.toUserId === null).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [encouragements],
  );

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <CardTitle>Group feed</CardTitle>
          <Badge variant="outline">{feed.length}</Badge>
        </div>
        <ul className="space-y-3">
          {feed.map((e) => {
            const from = byId.get(e.fromUserId);
            if (!from) return null;
            const mine = e.fromUserId === me.id;
            return (
              <li key={e.id} className={cn("flex gap-3 rounded-2xl p-2", mine && "bg-secondary")}>
                <Avatar user={from} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[13px] font-semibold">{from.shortName}</span>
                    <span aria-hidden="true">{KIND_META[e.kind].emoji}</span>
                    <span className="text-[11px] text-muted-foreground">{timeAgo(e.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 text-[13px] leading-relaxed">{e.message}</p>
                </div>
              </li>
            );
          })}
          {feed.length === 0 ? (
            <li className="py-8 text-center text-[13px] text-muted-foreground">
              No cheers yet — send the first one.
            </li>
          ) : null}
        </ul>
      </CardContent>
    </Card>
  );
}

export function Together() {
  const users = useApp((s) => s.data.users);
  const buddy = useBuddy();

  return (
    <div className="space-y-5 sm:space-y-6">
      <header>
        <div className="flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Users2 className="size-5" />
          </div>
          <div>
            <h1 className="text-[24px] font-bold leading-tight tracking-tight sm:text-[28px]">
              Community
            </h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {users.length} in the cohort. Buddies keep each other honest; the feed keeps everyone loud.
            </p>
          </div>
        </div>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <BuddyCard />
        <div className="space-y-4">
          <CheerComposer />
          {buddy ? null : (
            <Card className="border-dashed">
              <CardContent className="flex items-start gap-3">
                <Sparkles className="mt-0.5 size-5 shrink-0 text-primary" />
                <p className="text-[12.5px] text-muted-foreground">
                  Tip: pick a buddy to unlock the head-to-head view. The group feed works either way —
                  anyone can cheer.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <GroupFeed users={users} />
    </div>
  );
}
