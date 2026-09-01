import { useEffect, useState } from "react";
import { Flame, LoaderCircle, LogOut, Quote, RefreshCw, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

const MOTIVATIONAL_QUOTES = [
  {
    quote: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
    author: "Aristotle",
  },
  {
    quote: "Small daily improvements over time lead to stunning results.",
    author: "Robin Sharma",
  },
  {
    quote: "Discipline is choosing between what you want now and what you want most.",
    author: "Abraham Lincoln",
  },
  {
    quote: "Motivation gets you started. Habit keeps you going.",
    author: "Jim Ryun",
  },
  {
    quote: "Consistency is the DNA of mastery. Keep showing up every single day.",
    author: "Habit OS",
  },
  {
    quote: "Success is the sum of small efforts, repeated day in and day out.",
    author: "Robert Collier",
  },
];

export function SignIn() {
  const signIn = useAuth((s) => s.signIn);
  const error = useAuth((s) => s.error);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % MOTIVATIONAL_QUOTES.length);
    }, 8000);
    return () => clearInterval(timer);
  }, []);

  const nextQuote = () => {
    setQuoteIdx((prev) => (prev + 1) % MOTIVATIONAL_QUOTES.length);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim() || busy) return;
    setBusy(true);
    await signIn(email, password);
    setBusy(false);
  };

  const currentQuote = MOTIVATIONAL_QUOTES[quoteIdx];

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background px-4 py-12">
      {/* Background ambient lighting effects */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 size-[500px] -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 left-1/2 -z-10 size-[450px] -translate-x-1/2 rounded-full bg-primary/5 blur-[100px]" />

      <div className="w-full max-w-[420px] space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
              <Flame className="size-6" />
            </div>
            <div className="leading-tight">
              <h1 className="text-[19px] font-bold tracking-tight text-foreground">Habit OS</h1>
              <p className="text-[12px] font-medium text-muted-foreground">Discipline, daily</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-semibold text-primary">
            <Sparkles className="size-3" />
            <span>Daily Focus</span>
          </div>
        </div>

        {/* Motivational Quote Banner */}
        <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-card/80 p-5 shadow-sm backdrop-blur-md transition-all">
          <div className="flex items-start justify-between gap-3">
            <Quote className="size-5 shrink-0 text-primary/60" />
            <button
              type="button"
              onClick={nextQuote}
              title="Next quote"
              className="grid size-7 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <RefreshCw className="size-3.5" />
            </button>
          </div>

          <p className="mt-2 text-[13.5px] italic leading-relaxed text-foreground/90">
            "{currentQuote.quote}"
          </p>
          <p className="mt-2 text-right text-[11.5px] font-semibold text-muted-foreground">
            — {currentQuote.author}
          </p>
        </div>

        {/* Login Form Card */}
        <form onSubmit={submit} className="card-elevated space-y-4 p-6 sm:p-7">
          <div className="border-b border-border/60 pb-3">
            <h2 className="text-[17px] font-semibold tracking-tight text-foreground">Sign in</h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              Enter your email and password to log into your tracker.
            </p>
          </div>

          <Field label="Email">
            <Input
              type="email"
              autoComplete="username"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>

          <Field label="Password">
            <Input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>

          {error ? (
            <p
              role="alert"
              className="rounded-xl bg-destructive/10 p-3 text-[12.5px] leading-relaxed text-destructive"
            >
              {error}
            </p>
          ) : null}

          <Button
            type="submit"
            className="w-full text-[13.5px] font-semibold shadow-md shadow-primary/20"
            disabled={busy || !email.trim() || !password.trim()}
          >
            {busy ? <LoaderCircle className="animate-spin" /> : null}
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </div>
    </div>
  );
}

/**
 * Signed in with a real account that has no `app_users` row. This is the
 * single most likely setup mistake (step 2 done, step 3 skipped), so it says
 * exactly what to fix rather than showing an empty tracker.
 */
export function Unprovisioned() {
  const email = useAuth((s) => s.email);
  const signOut = useAuth((s) => s.signOut);

  return (
    <div className="grid min-h-dvh place-items-center bg-background px-4 py-10">
      <div className="card-elevated w-full max-w-[460px] space-y-4 p-6">
        <h2 className="text-[16px] font-semibold tracking-tight">Account not linked yet</h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          You're signed in as <strong className="text-foreground">{email}</strong>, but this
          account isn't linked to a profile yet, so there's nothing to show.
        </p>
        <div className="rounded-xl bg-muted/60 p-4 text-[12.5px] leading-relaxed">
          <p className="font-medium text-foreground">To fix it</p>
          <p className="mt-1.5 text-muted-foreground">
            In Supabase, run the <code className="font-mono text-[12px]">insert into public.app_users …</code>{" "}
            block at the bottom of <code className="font-mono text-[12px]">supabase/schema.sql</code>,
            with this account's User UID from <strong>Authentication → Users</strong>.
          </p>
        </div>
        <Button variant="outline" className="w-full" onClick={() => void signOut()}>
          <LogOut /> Sign out
        </Button>
      </div>
    </div>
  );
}
