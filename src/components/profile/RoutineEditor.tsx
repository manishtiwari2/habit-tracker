import { useMemo, useState } from "react";
import type { Level, WinPillar } from "@/lib/types";
import { useApp, useCurrentProfile } from "@/lib/store";
import { LEVELS, LEVEL_ORDER, PILLARS } from "@/lib/p30";
import { compactRoutine, hasCustomRoutine, winLevel } from "@/lib/routine";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Build your own routine from the 5 daily wins: for each one, pick whether you
 * follow the Starter, Standard or Athlete version. Your leaderboard stays your
 * level; this changes what you promise to do each day.
 */
export function RoutineEditor() {
  const me = useCurrentProfile();
  const saveRoutine = useApp((s) => s.saveRoutine);

  const saved = useMemo(
    () => Object.fromEntries(PILLARS.map((p) => [p.id, winLevel(me, p.id)])) as Record<WinPillar, Level>,
    [me],
  );
  const [chosen, setChosen] = useState<Record<WinPillar, Level>>(saved);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");

  const dirty = PILLARS.some((p) => chosen[p.id] !== saved[p.id]);
  const custom = hasCustomRoutine({ level: me.level, routine: compactRoutine(chosen, me.level) });

  const pick = (pillar: WinPillar, level: Level) => {
    setChosen((c) => ({ ...c, [pillar]: level }));
    setState("idle");
  };

  const reset = () => {
    setChosen(Object.fromEntries(PILLARS.map((p) => [p.id, me.level])) as Record<WinPillar, Level>);
    setState("idle");
  };

  const save = async () => {
    setState("saving");
    const ok = await saveRoutine(compactRoutine(chosen, me.level));
    setState(ok ? "saved" : "failed");
  };

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <div>
        <div className="text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-primary">My routine</div>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Mix your 5 daily wins from different levels, for example Athlete Body with Starter Mind. You stay on the{" "}
          <b className="text-foreground">{LEVELS[me.level].label}</b> leaderboard.
        </p>
      </div>

      <div className="space-y-4">
        {PILLARS.map((p) => (
          <div key={p.id}>
            <div className="mb-1.5 flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-[0.04em]">
              <span aria-hidden="true">{p.emoji}</span> {p.label}
            </div>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={`${p.label} level`}>
              {LEVEL_ORDER.map((level) => {
                const on = chosen[p.id] === level;
                return (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => pick(p.id, level)}
                    className={cn(
                      "h-10 rounded-xl border-[1.5px] text-[12px] font-extrabold uppercase transition-colors focus-ring",
                      on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-foreground",
                    )}
                  >
                    {LEVELS[level].label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[12.5px] leading-snug text-muted-foreground">{LEVELS[chosen[p.id]].wins[p.id]}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={!dirty || state === "saving"} onClick={() => void save()}>
          {state === "saving" ? "Saving…" : custom ? "Save my mix" : "Save"}
        </Button>
        <Button size="sm" variant="outline" onClick={reset} disabled={!custom && !dirty}>
          Back to {LEVELS[me.level].label}
        </Button>
        {state === "saved" ? <span className="text-[12.5px] font-semibold text-primary">Saved</span> : null}
        {state === "failed" ? (
          <span role="alert" className="text-[12.5px] text-destructive">
            Could not save. Please try again.
          </span>
        ) : null}
      </div>
    </div>
  );
}
