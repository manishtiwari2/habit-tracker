import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { Level } from "@/lib/types";
import { useApp, useCurrentProfile } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { LEVELS, LEVEL_ORDER, PILLARS } from "@/lib/p30";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Shown once to someone who signed in with Google, because Google does not tell
 * us a level. Email sign-up asks for it on the sign-up form instead.
 */
export function ChooseLevel() {
  const me = useCurrentProfile();
  const setLevel = useApp((s) => s.setLevel);
  const chooseLevel = useAuth((s) => s.chooseLevel);
  const error = useAuth((s) => s.error);
  const signOut = useAuth((s) => s.signOut);

  const [picked, setPicked] = useState<Level | null>(null);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!picked || busy) return;
    setBusy(true);
    await setLevel(picked);
    await chooseLevel(picked);
    setBusy(false);
  };

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[440px] bg-background px-4 pb-10 pt-[calc(2rem+env(safe-area-inset-top))]">
      <span className="text-[11.5px] font-extrabold uppercase tracking-[0.16em] text-primary">One last step</span>
      <h1 className="mt-2 text-[34px] font-black uppercase leading-[0.95] tracking-tight">
        Welcome,
        <br />
        {me.shortName}
      </h1>
      <p className="mt-3 text-[14px] text-muted-foreground">
        Pick your level. Choose honestly: you can level up later, never down.
      </p>

      <div className="mt-6 space-y-2.5" role="radiogroup" aria-label="Level">
        {LEVEL_ORDER.map((id) => {
          const level = LEVELS[id];
          const on = picked === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPicked(id)}
              className={cn(
                "w-full rounded-2xl border-[1.5px] p-4 text-left transition-colors focus-ring",
                on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
              )}
            >
              <div className="text-[15px] font-black uppercase tracking-[0.04em]">{level.label}</div>
              <p className={cn("mt-1 text-[12.5px] leading-snug", on ? "text-primary-foreground/75" : "text-muted-foreground")}>
                {level.blurb}
              </p>
            </button>
          );
        })}
      </div>

      {picked ? (
        <div className="mt-5 rounded-2xl border border-border bg-card p-4">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-muted-foreground">
            Your 5 daily wins as a {LEVELS[picked].label}
          </div>
          <ul className="mt-2.5 space-y-2">
            {PILLARS.map((p) => (
              <li key={p.id} className="flex gap-2.5 text-[13px] leading-snug">
                <span aria-hidden="true">{p.emoji}</span>
                <span>
                  <b className="font-extrabold">{p.label}.</b>{" "}
                  <span className="text-muted-foreground">{LEVELS[picked].wins[p.id]}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-3 text-[12.5px] leading-relaxed text-destructive">
          {error}
        </p>
      ) : null}

      <Button
        className="mt-5 h-[54px] w-full rounded-2xl text-[14px] font-black uppercase tracking-[0.06em]"
        disabled={!picked || busy}
        onClick={() => void confirm()}
      >
        {busy ? <LoaderCircle className="animate-spin" /> : null}
        {picked ? `Start as ${LEVELS[picked].label}` : "Pick a level"}
      </Button>

      <button
        type="button"
        onClick={() => void signOut()}
        className="mt-4 w-full text-center text-[12.5px] font-semibold text-muted-foreground focus-ring"
      >
        Use a different account
      </button>
    </div>
  );
}
