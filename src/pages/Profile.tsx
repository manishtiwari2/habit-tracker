import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Flame, Medal } from "lucide-react";
import { useApp, useCohortScores, useCohortWeekScores, useCurrentProfile } from "@/lib/store";
import { buildLeaderboard, currentChallengeWeek } from "@/lib/scoring";
import { routineLabel } from "@/lib/routine";
import { LEVELS } from "@/lib/p30";
import { useHashParam } from "@/lib/useRoute";
import type { User } from "@/lib/types";
import { Avatar } from "@/components/common/Avatar";
import { AvatarEditor } from "@/components/profile/AvatarEditor";
import { Directory } from "@/components/profile/Directory";
import { InviteCard } from "@/components/profile/InviteCard";
import { RoutineEditor } from "@/components/profile/RoutineEditor";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";

const BIO_MAX = 300;
const GOAL_MAX = 120;

/** Your own profile, or another member's when the address says `?u=<id>`. */
export function Profile() {
  const me = useCurrentProfile();
  const users = useApp((s) => s.data.users);
  const wanted = useHashParam("u");

  if (wanted && wanted !== me.id) {
    const person = users.find((u) => u.id === wanted);
    return person ? <ProfileView user={person} /> : <Missing />;
  }
  return <MyProfile />;
}

function Missing() {
  return (
    <div className="space-y-4">
      <BackToCommunity />
      <p className="rounded-2xl border border-border bg-card p-6 text-center text-[13.5px] text-muted-foreground">
        We could not find that member. They may have left the community.
      </p>
    </div>
  );
}

function BackToCommunity() {
  return (
    <a
      href="#/profile"
      className="inline-flex items-center gap-1.5 text-[12.5px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground hover:text-foreground focus-ring"
    >
      <ArrowLeft className="size-3.5" /> Community
    </a>
  );
}

/* -------------------------------------------------------------------------- */
/* Someone else                                                                */
/* -------------------------------------------------------------------------- */

function ProfileView({ user }: { user: User }) {
  const scores = useCohortScores();
  const users = useApp((s) => s.data.users);
  const week = useMemo(() => currentChallengeWeek(), []);
  const weekScores = useCohortWeekScores(week);

  const stats = useMemo(() => {
    const rows = buildLeaderboard(users, scores, weekScores);
    const index = rows.findIndex((r) => r.userId === user.id);
    const s = scores[user.id];
    return {
      rank: index >= 0 ? index + 1 : null,
      weekPoints: index >= 0 ? rows[index].scoreValue : 0,
      points: s?.points ?? 0,
      streak: s?.currentStreak ?? 0,
      badges: s?.badges.length ?? 0,
    };
  }, [users, scores, weekScores, user.id]);

  return (
    <div className="space-y-5">
      <BackToCommunity />

      <div className="flex items-center gap-4">
        <Avatar user={user} size={96} />
        <div className="min-w-0">
          <h1 className="text-[28px] font-black uppercase leading-[1] tracking-tight">{user.name}</h1>
          <p className="mt-1.5 text-[12px] font-extrabold uppercase tracking-[0.1em] text-primary">{routineLabel(user)}</p>
        </div>
      </div>

      {user.goal ? (
        <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-primary">My goal</div>
          <p className="mt-1 text-[15px] font-semibold leading-snug">{user.goal}</p>
        </div>
      ) : null}

      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-muted-foreground">About me</div>
        {user.bio ? (
          <p className="mt-1.5 whitespace-pre-line text-[14px] leading-relaxed">{user.bio}</p>
        ) : (
          <p className="mt-1.5 text-[13.5px] italic text-muted-foreground">{user.shortName} has not written an intro yet.</p>
        )}
      </div>

      <dl className="grid grid-cols-3 gap-2.5">
        {[
          { label: `Week ${week} rank`, value: stats.rank ? `#${stats.rank}` : "–" },
          { label: "Points", value: String(stats.points) },
          { label: "Week points", value: String(stats.weekPoints) },
        ].map((m) => (
          <div key={m.label} className="rounded-2xl border border-border bg-card p-3 text-center">
            <dd className="text-[22px] font-black leading-none tnum">{m.value}</dd>
            <dt className="mt-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground">{m.label}</dt>
          </div>
        ))}
      </dl>

      <div className="flex items-center gap-4 text-[13px] font-semibold text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Flame className="size-4" /> {stats.streak}-day streak
        </span>
        <span className="flex items-center gap-1.5">
          <Medal className="size-4" /> {stats.badges} {stats.badges === 1 ? "badge" : "badges"}
        </span>
        <span>{LEVELS[user.level].label} board</span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* You                                                                         */
/* -------------------------------------------------------------------------- */

function MyProfile() {
  const me = useCurrentProfile();
  const saveProfileDetails = useApp((s) => s.saveProfileDetails);

  const [name, setName] = useState(me.name);
  const [bio, setBio] = useState(me.bio ?? "");
  const [goal, setGoal] = useState(me.goal ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");

  // If another tab or device changes the profile, follow it.
  useEffect(() => {
    setName(me.name);
    setBio(me.bio ?? "");
    setGoal(me.goal ?? "");
  }, [me.id, me.name, me.bio, me.goal]);

  const dirty = name.trim() !== me.name || bio.trim() !== (me.bio ?? "") || goal.trim() !== (me.goal ?? "");

  const save = async () => {
    if (!name.trim()) return;
    setState("saving");
    setState((await saveProfileDetails({ name, bio, goal })) ? "saved" : "failed");
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <header>
        <span className="text-[11.5px] font-extrabold uppercase tracking-[0.16em] text-primary">
          {routineLabel(me)}
        </span>
        <h1 className="mt-1.5 text-[34px] font-black uppercase leading-none tracking-tight">My profile</h1>
        <p className="mt-2 text-[12.5px] text-muted-foreground">Everyone in the community can read your name, picture, goal and intro.</p>
      </header>

      <div className="space-y-5 rounded-2xl border border-border bg-card p-4">
        <AvatarEditor />

        <Field label="Name">
          <Input value={name} maxLength={60} onChange={(e) => (setName(e.target.value), setState("idle"))} autoComplete="name" />
        </Field>

        <Field label="My goal" hint={`${goal.length}/${GOAL_MAX} · what you want out of the 30 days`}>
          <Input
            value={goal}
            maxLength={GOAL_MAX}
            placeholder="e.g. Crack my placement interviews"
            onChange={(e) => (setGoal(e.target.value), setState("idle"))}
          />
        </Field>

        <Field label="About me" hint={`${bio.length}/${BIO_MAX} · say hello to the group`}>
          <Textarea
            value={bio}
            maxLength={BIO_MAX}
            rows={4}
            placeholder="Where you are from, what you are working on, why you joined."
            onChange={(e) => (setBio(e.target.value), setState("idle"))}
          />
        </Field>

        <div className="flex items-center gap-3">
          <Button disabled={!dirty || !name.trim() || state === "saving"} onClick={() => void save()}>
            {state === "saving" ? "Saving…" : "Save profile"}
          </Button>
          {state === "saved" ? <span className="text-[12.5px] font-semibold text-primary">Saved</span> : null}
          {state === "failed" ? (
            <span role="alert" className="text-[12.5px] text-destructive">
              Could not save. Please try again.
            </span>
          ) : null}
        </div>
      </div>

      <InviteCard />
      <RoutineEditor />
      <Directory />
    </div>
  );
}
