import { useEffect, useState } from "react";
import { Flame, LoaderCircle, Quote, RefreshCw, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth";
import type { Level } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { cn } from "@/lib/utils";

const MOTIVATIONAL_QUOTES = [
  { quote: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.", author: "Aristotle" },
  { quote: "The real skill we're training isn't running or eating clean. It's sticking to a plan for 30 days.", author: "Project 30" },
  { quote: "Discipline is choosing between what you want now and what you want most.", author: "Abraham Lincoln" },
  { quote: "Motivation gets you started. Habit keeps you going.", author: "Jim Ryun" },
  { quote: "A small day beats a zero day. Never miss twice.", author: "Project 30" },
  { quote: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
];

const LEVELS: { id: Level; label: string; hint: string }[] = [
  { id: "starter", label: "Starter", hint: "30 min exercise · no sugar · 5 min meditation" },
  { id: "standard", label: "Standard", hint: "Workout 5×/wk · no junk · 10 min meditation" },
  { id: "athlete", label: "Athlete", hint: "3 km run daily · 1–2 hr skill · full journal" },
];

export function SignIn() {
  const signIn = useAuth((s) => s.signIn);
  const signUp = useAuth((s) => s.signUp);
  const error = useAuth((s) => s.error);
  const notice = useAuth((s) => s.notice);

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [level, setLevel] = useState<Level>("starter");
  const [busy, setBusy] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setQuoteIdx((p) => (p + 1) % MOTIVATIONAL_QUOTES.length), 8000);
    return () => clearInterval(timer);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim() || busy) return;
    if (mode === "signup" && !name.trim()) return;
    setBusy(true);
    if (mode === "signup") {
      await signUp(email, password, name, level);
    } else {
      await signIn(email, password);
    }
    setBusy(false);
  };

  const currentQuote = MOTIVATIONAL_QUOTES[quoteIdx];
  const isSignup = mode === "signup";

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 size-[500px] -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 left-1/2 -z-10 size-[450px] -translate-x-1/2 rounded-full bg-primary/5 blur-[100px]" />

      <div className="w-full max-w-[440px] space-y-6">
        {/* Brand header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
              <Flame className="size-6" />
            </div>
            <div className="leading-tight">
              <h1 className="text-[19px] font-bold tracking-tight text-foreground">Project 30</h1>
              <p className="text-[12px] font-medium text-muted-foreground">30 days · make yourself proud</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-semibold text-primary">
            <Sparkles className="size-3" />
            <span>1–30 Nov</span>
          </div>
        </div>

        {/* Quote banner */}
        <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-card/80 p-5 shadow-sm backdrop-blur-md">
          <div className="flex items-start justify-between gap-3">
            <Quote className="size-5 shrink-0 text-primary/60" />
            <button
              type="button"
              onClick={() => setQuoteIdx((p) => (p + 1) % MOTIVATIONAL_QUOTES.length)}
              title="Next quote"
              className="grid size-7 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <RefreshCw className="size-3.5" />
            </button>
          </div>
          <p className="mt-2 text-[13.5px] italic leading-relaxed text-foreground/90">"{currentQuote.quote}"</p>
          <p className="mt-2 text-right text-[11.5px] font-semibold text-muted-foreground">— {currentQuote.author}</p>
        </div>

        {/* Auth card */}
        <form onSubmit={submit} className="card-elevated space-y-4 p-6 sm:p-7">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  "rounded-lg py-1.5 text-[13px] font-semibold transition-colors",
                  mode === m ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m === "signin" ? "Sign in" : "Sign up"}
              </button>
            ))}
          </div>

          <div className="border-b border-border/60 pb-3">
            <h2 className="text-[17px] font-semibold tracking-tight text-foreground">
              {isSignup ? "Join Project 30" : "Welcome back"}
            </h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              {isSignup
                ? "Create your account and pick your starting level."
                : "Sign in to continue your challenge."}
            </p>
          </div>

          {isSignup ? (
            <Field label="Your name">
              <Input
                autoComplete="name"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Manish Tiwari"
              />
            </Field>
          ) : null}

          <Field label="Email">
            <Input
              type="email"
              autoComplete="username"
              autoFocus={!isSignup}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
            <div className="space-y-1.5">
              <span className="text-[12px] font-medium text-muted-foreground">Starting level</span>
              <div className="grid gap-1.5">
                {LEVELS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLevel(l.id)}
                    className={cn(
                      "flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors",
                      level === l.id
                        ? "border-primary bg-primary/5"
                        : "border-border hover:bg-accent/50",
                    )}
                  >
                    <span className="text-[13px] font-semibold text-foreground">{l.label}</span>
                    <span className="text-[11px] text-muted-foreground">{l.hint}</span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">You can level up mid-challenge, never down.</p>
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
            className="w-full text-[13.5px] font-semibold shadow-md shadow-primary/20"
            disabled={busy || !email.trim() || !password.trim() || (isSignup && !name.trim())}
          >
            {busy ? <LoaderCircle className="animate-spin" /> : null}
            {busy ? (isSignup ? "Creating…" : "Signing in…") : isSignup ? "Create account" : "Sign in"}
          </Button>
        </form>
      </div>
    </div>
  );
}
