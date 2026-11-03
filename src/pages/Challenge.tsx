import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  PartyPopper,
  Rocket,
} from "lucide-react";
import type { CheckIn, WinPillar } from "@/lib/types";
import { useApp, useCurrentProfile, useMyCheckIns, useMyScore } from "@/lib/store";
import {
  BAD_DAY_MINIMUM,
  JOURNAL_QUESTIONS,
  LEVELS,
  MILESTONES,
  NON_NEGOTIABLES,
  P30_END,
  P30_START,
  PILLARS,
  WEEK_ARC,
  makeCheckIn,
  milestoneFor,
  p30Date,
  p30DayNumber,
  p30Week,
  winsCount,
} from "@/lib/p30";
import { winTexts } from "@/lib/routine";
import { todayISO } from "@/lib/date";
import { Card, CardContent, CardLabel, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input, Textarea } from "@/components/ui/field";
import { ProgressRing } from "@/components/common/ProgressRing";
import { CommitmentCard } from "@/components/challenge/CommitmentCard";
import { BaselineCard } from "@/components/challenge/BaselineCard";
import { ReferenceCard } from "@/components/challenge/ReferenceCard";
import { cn } from "@/lib/utils";

/** A tickable row used for both Daily Wins and non-negotiables. */
function TickRow({
  checked,
  onToggle,
  title,
  subtitle,
  emoji,
}: {
  checked: boolean;
  onToggle: () => void;
  title: string;
  subtitle?: string;
  emoji?: string;
}) {
  return (
    <button
      onClick={onToggle}
      className={cn(
        "flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-all focus-ring",
        checked
          ? "border-[hsl(var(--success)/0.45)] bg-[hsl(var(--success)/0.07)]"
          : "border-border hover:border-foreground/20",
      )}
    >
      <span
        className={cn(
          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border text-[11px] font-bold transition-colors",
          checked
            ? "border-[hsl(var(--success))] bg-[hsl(var(--success))] text-white"
            : "border-border text-transparent",
        )}
        aria-hidden="true"
      >
        ✓
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13.5px] font-semibold">
          {emoji ? <span aria-hidden="true">{emoji}</span> : null}
          {title}
        </span>
        {subtitle ? (
          <span className="mt-0.5 block text-[12px] leading-snug text-muted-foreground">
            {subtitle}
          </span>
        ) : null}
      </span>
    </button>
  );
}

/**
 * Nightly reflection fields. Keyed by day in the parent so it remounts with the
 * right initial values instead of needing sync effects while typing.
 */
function CheckInNotes({
  initial,
  journalCount,
  onSave,
}: {
  initial?: CheckIn;
  journalCount: number;
  onSave: (patch: Partial<CheckIn>) => void;
}) {
  const [winOfDay, setWinOfDay] = useState(initial?.winOfDay ?? "");
  const [hardest, setHardest] = useState(initial?.hardestMoment ?? "");
  const [mood, setMood] = useState(initial?.mood ?? 0);
  const [journal, setJournal] = useState<string[]>(
    initial?.journal ?? JOURNAL_QUESTIONS.map(() => ""),
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-[13px] font-medium">Win of the day</label>
          <Input
            value={winOfDay}
            onChange={(e) => setWinOfDay(e.target.value)}
            onBlur={() => onSave({ winOfDay: winOfDay.trim() || undefined })}
            placeholder="One line — what went well?"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-medium">Hardest moment</label>
          <Input
            value={hardest}
            onChange={(e) => setHardest(e.target.value)}
            onBlur={() => onSave({ hardestMoment: hardest.trim() || undefined })}
            placeholder="What nearly broke the chain?"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-[13px] font-medium">
          Mood <span className="text-muted-foreground">/ 10</span>
        </label>
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              onClick={() => {
                setMood(n);
                onSave({ mood: n });
              }}
              className={cn(
                "size-8 rounded-lg border text-[12px] font-semibold tnum transition-colors focus-ring",
                mood === n
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-accent",
              )}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 border-t border-border pt-3">
        <CardLabel>Journal</CardLabel>
        {JOURNAL_QUESTIONS.slice(0, journalCount).map((q, i) => (
          <div key={i} className="space-y-1">
            <p className="text-[12px] text-muted-foreground">
              {i + 1}. {q}
            </p>
            <Textarea
              value={journal[i] ?? ""}
              onChange={(e) => {
                const next = [...journal];
                next[i] = e.target.value;
                setJournal(next);
              }}
              onBlur={() => onSave({ journal })}
              className="min-h-[54px]"
              placeholder="Your answer…"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function Challenge() {
  const me = useCurrentProfile();
  const checkIns = useMyCheckIns();
  const score = useMyScore();
  const saveCheckIn = useApp((s) => s.saveCheckIn);

  const today = todayISO();
  const todayDay = p30DayNumber(today);
  const started = today >= P30_START;
  const ended = today > P30_END;
  const maxDay = todayDay ?? (ended ? 30 : 0);

  const [activeDay, setActiveDay] = useState<number>(todayDay ?? (ended ? 30 : 1));
  const clampedDay = Math.max(1, Math.min(activeDay, Math.max(1, maxDay || 30)));

  const daysDone = checkIns.filter((c) => winsCount(c) === PILLARS.length).length;
  const weekNum = p30Week(clampedDay);
  const arc = WEEK_ARC.find((w) => w.week === weekNum)!;
  const milestone = milestoneFor(clampedDay);

  const date = p30Date(clampedDay);
  const stored = checkIns.find((c) => c.date === date);
  const draft: CheckIn = stored ?? makeCheckIn(me.id, date, clampedDay, me.level);
  const editable = started && clampedDay <= maxDay;

  const update = (patch: Partial<CheckIn>) => {
    if (!editable) return;
    void saveCheckIn({ ...draft, ...patch, userId: me.id, date, day: clampedDay });
  };

  const toggleWin = (p: WinPillar) =>
    update({ wins: { ...draft.wins, [p]: !draft.wins[p] } });

  const toggleNonNeg = (id: string) =>
    update({
      nonNegotiables: { ...draft.nonNegotiables, [id]: !draft.nonNegotiables[id] },
    });

  // A custom routine can take any single win from another level; a bad day is
  // always the Starter version of everything.
  const winDefs = draft.badDay ? LEVELS.starter.wins : winTexts({ level: draft.level, routine: me.routine });
  const journalCount = draft.badDay || draft.level === "starter" ? 1 : JOURNAL_QUESTIONS.length;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* ---------------------------------------------------------------- */}
      {/* Header                                                            */}
      {/* ---------------------------------------------------------------- */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Rocket className="size-6" />
          </div>
          <div>
            <p className="text-[12.5px] font-medium text-muted-foreground">
              Project 30 · 1–30 Nov 2026
            </p>
            <h1 className="text-[24px] font-bold leading-tight tracking-tight sm:text-[28px]">
              {started ? `Day ${clampedDay} of 30` : "Starts Day 1"}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <Badge variant="primary">{LEVELS[me.level].label}</Badge>
            <p className="mt-1.5 text-[11.5px] font-medium text-muted-foreground">
              Week {weekNum} · {arc.title}
            </p>
            <p className="mt-1 flex items-center justify-end gap-2 text-[11.5px] font-semibold tnum">
              <span className="text-muted-foreground">🔥 {score.currentStreak}d</span>
              <span className="text-muted-foreground">· ⭐ {score.points} pts</span>
            </p>
          </div>
          <ProgressRing value={daysDone / 30} size={62} thickness={7}>
            <div className="text-center leading-none">
              <div className="text-[16px] font-bold tnum">{daysDone}</div>
              <div className="text-[8.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                clean
              </div>
            </div>
          </ProgressRing>
        </div>
      </header>

      <p className="-mt-2 text-[13px] leading-relaxed text-muted-foreground">{arc.text}</p>

      {/* Day navigation */}
      {started ? (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={clampedDay <= 1}
            onClick={() => setActiveDay(clampedDay - 1)}
          >
            <ChevronLeft /> Prev
          </Button>
          <span className="text-[12.5px] font-medium text-muted-foreground tnum">
            {date}
            {!editable ? " · locked" : ""}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={clampedDay >= maxDay}
            onClick={() => setActiveDay(clampedDay + 1)}
          >
            Next <ChevronRight />
          </Button>
          {clampedDay !== (todayDay ?? clampedDay) ? (
            <Button variant="ghost" size="sm" onClick={() => setActiveDay(todayDay ?? 30)}>
              Jump to today
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Milestone callout */}
      {milestone ? (
        <Card className="border-[hsl(var(--success)/0.3)] bg-[hsl(var(--success)/0.05)]">
          <CardContent className="flex items-start gap-3">
            <PartyPopper className="mt-0.5 size-5 shrink-0 text-[hsl(var(--success))]" />
            <div>
              <p className="text-[14px] font-bold">
                Day {milestone.day} · {milestone.title}
              </p>
              <p className="mt-0.5 text-[13px] text-muted-foreground">{milestone.prompt}</p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {started ? (
        <>
          {/* -------------------------------------------------------------- */}
          {/* Daily Wins + non-negotiables                                    */}
          {/* -------------------------------------------------------------- */}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle>The 5 Daily Wins</CardTitle>
                  <span className="text-[12.5px] font-semibold text-muted-foreground tnum">
                    {winsCount(draft)}/5
                  </span>
                </div>

                <label className="flex items-start gap-3 rounded-2xl bg-muted/40 p-3">
                  <Switch
                    checked={draft.badDay}
                    disabled={!editable}
                    onCheckedChange={(v) => update({ badDay: v })}
                  />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold">Bad day</span>
                    <span className="mt-0.5 block text-[11.5px] leading-snug text-muted-foreground">
                      {BAD_DAY_MINIMUM}
                    </span>
                  </span>
                </label>

                <div className="space-y-2">
                  {PILLARS.map((p) => (
                    <TickRow
                      key={p.id}
                      emoji={p.emoji}
                      title={p.label}
                      subtitle={winDefs[p.id]}
                      checked={!!draft.wins[p.id]}
                      onToggle={() => toggleWin(p.id)}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card>
                <CardContent className="space-y-3">
                  <CardTitle>Non-negotiables</CardTitle>
                  <p className="-mt-1 text-[12px] text-muted-foreground">
                    Every level. The ground rules.
                  </p>
                  <div className="space-y-2">
                    {NON_NEGOTIABLES.map((n) => (
                      <TickRow
                        key={n.id}
                        title={n.label}
                        subtitle={n.hint}
                        checked={!!draft.nonNegotiables[n.id]}
                        onToggle={() => toggleNonNeg(n.id)}
                      />
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* -------------------------------------------------------------- */}
          {/* Nightly check-in                                                */}
          {/* -------------------------------------------------------------- */}
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <CardTitle>Nightly check-in</CardTitle>
                <Badge variant={stored ? "success" : "outline"}>
                  {stored ? "Saved" : "Not yet"}
                </Badge>
              </div>
              {editable ? (
                <CheckInNotes
                  key={clampedDay}
                  initial={stored}
                  journalCount={journalCount}
                  onSave={update}
                />
              ) : (
                <p className="text-[13px] text-muted-foreground">
                  Check-ins open on Day 1 and close each night. You can review past days but not
                  edit future ones.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="border-dashed">
          <CardContent className="py-8 text-center">
            <Rocket className="mx-auto size-6 text-primary" />
            <p className="mt-2 text-[14px] font-semibold">The challenge starts 1 Nov 2026</p>
            <p className="mx-auto mt-1 max-w-[360px] text-[12.5px] text-muted-foreground">
              Fill in your commitment and Day 0 baseline now so you're ready to win Day 1.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Commitment · Baseline · Playbook                                  */}
      {/* ---------------------------------------------------------------- */}
      <CommitmentCard />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <BaselineCard />
        <ReferenceCard />
      </div>

      {/* Milestones overview */}
      <Card>
        <CardContent className="space-y-3">
          <CardLabel>Milestones</CardLabel>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {MILESTONES.map((m) => {
              const reached = started && maxDay >= m.day;
              return (
                <div
                  key={m.day}
                  className={cn(
                    "rounded-2xl border p-3",
                    reached
                      ? "border-[hsl(var(--success)/0.4)] bg-[hsl(var(--success)/0.06)]"
                      : "border-border",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold tnum">Day {m.day}</span>
                    {reached ? <PartyPopper className="size-4 text-[hsl(var(--success))]" /> : null}
                  </div>
                  <p className="mt-0.5 text-[13px] font-semibold">{m.title}</p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
