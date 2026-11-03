import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "@/lib/auth";
import type { Level } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { cn } from "@/lib/utils";

const LEVELS: { id: Level; label: string; hint: string }[] = [
  { id: "starter", label: "Starter", hint: "30 min exercise · no sugar · 5 min meditation" },
  { id: "standard", label: "Standard", hint: "Workout 5×/week · no junk · 10 min meditation" },
  { id: "athlete", label: "Athlete", hint: "3 km run daily · 1–2 hr skill · full journal" },
];

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function SignIn() {
  const signIn = useAuth((s) => s.signIn);
  const signUp = useAuth((s) => s.signUp);
  const signInWithGoogle = useAuth((s) => s.signInWithGoogle);
  const error = useAuth((s) => s.error);
  const notice = useAuth((s) => s.notice);

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [level, setLevel] = useState<Level>("starter");
  const [busy, setBusy] = useState(false);

  const isSignup = mode === "signup";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim() || busy) return;
    if (isSignup && !name.trim()) return;
    setBusy(true);
    if (isSignup) {
      await signUp(email, password, name, level);
    } else {
      await signIn(email, password);
    }
    setBusy(false);
  };

  const google = async () => {
    if (busy) return;
    setBusy(true);
    await signInWithGoogle();
    setBusy(false);
  };

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[440px] bg-background px-4 pb-10 pt-[calc(1.25rem+env(safe-area-inset-top))]">
      {/* Splash */}
      <div className="relative overflow-hidden px-1 pb-6 pt-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -top-5 select-none text-[190px] font-black leading-none tracking-[-0.08em] text-card"
        >
          30
        </div>
        <div className="relative">
          <span className="text-[11.5px] font-extrabold uppercase tracking-[0.16em] text-primary">
            The 30 day challenge
          </span>
          <h1 className="mt-3 text-[44px] font-black uppercase leading-[0.95] tracking-tight">
            Project
            <br />
            30
          </h1>
          <p className="mt-3 max-w-[260px] text-[14px] text-muted-foreground">
            Pick your level. Earn points. Climb the board.
          </p>
        </div>
      </div>

      {/* Google first: one tap, no password to remember */}
      <button
        type="button"
        onClick={() => void google()}
        disabled={busy}
        className="flex h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-white text-[15px] font-bold text-[#1f1f1f] transition-transform focus-ring active:scale-[0.98] disabled:opacity-60"
      >
        <GoogleG />
        Continue with Google
      </button>

      <div className="my-4 flex items-center gap-3 text-[11.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground/70">
        <span className="h-px flex-1 bg-border" />
        or email
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div className="flex gap-5 border-b border-border" role="tablist">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "-mb-px border-b-[3px] py-2.5 text-[13px] font-extrabold uppercase tracking-[0.04em] transition-colors focus-ring",
                mode === m ? "border-primary text-foreground" : "border-transparent text-muted-foreground/70",
              )}
            >
              {m === "signin" ? "Sign in" : "Sign up"}
            </button>
          ))}
        </div>

        {isSignup ? (
          <Field label="Name">
            <Input
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Manish Tiwari"
            />
          </Field>
        ) : null}

        <Field label="Email">
          <Input
            type="email"
            inputMode="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </Field>

        <Field label="Password">
          <Input
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isSignup ? "At least 6 characters" : undefined}
          />
        </Field>

        {isSignup ? (
          <div className="space-y-2">
            <span className="text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
              Your level
            </span>
            <div className="grid grid-cols-3 gap-2">
              {LEVELS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={level === l.id}
                  onClick={() => setLevel(l.id)}
                  className={cn(
                    "h-11 rounded-xl border-[1.5px] text-[12.5px] font-extrabold uppercase transition-colors focus-ring",
                    level === l.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground",
                  )}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <p className="text-[12px] text-muted-foreground">
              {LEVELS.find((l) => l.id === level)?.hint}. You can level up mid-challenge, never down.
            </p>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-[12.5px] leading-relaxed text-destructive">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="rounded-xl bg-primary/10 p-3 text-[12.5px] leading-relaxed text-primary">{notice}</p>
        ) : null}

        <Button
          type="submit"
          className="h-[54px] w-full rounded-2xl text-[14px] font-black uppercase tracking-[0.06em]"
          disabled={busy || !email.trim() || !password.trim() || (isSignup && !name.trim())}
        >
          {busy ? <LoaderCircle className="animate-spin" /> : null}
          {busy ? (isSignup ? "Creating…" : "Signing in…") : isSignup ? "Create account" : "Sign in"}
        </Button>
        <p className="text-center text-[12.5px] text-muted-foreground">Sign up takes 60 seconds. No spreadsheets.</p>
      </form>
    </div>
  );
}
