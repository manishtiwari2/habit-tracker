import { useState } from "react";
import { Flame, LoaderCircle, LogOut } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export function SignIn() {
  const signIn = useAuth((s) => s.signIn);
  const error = useAuth((s) => s.error);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || busy) return;
    setBusy(true);
    await signIn(email, password);
    setBusy(false);
  };

  return (
    <div className="grid min-h-dvh place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-[380px]">
        <div className="mb-7 flex items-center gap-2.5">
          <div className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Flame className="size-[19px]" />
          </div>
          <div className="leading-tight">
            <h1 className="text-[17px] font-bold tracking-tight">Habit OS</h1>
            <p className="text-[12.5px] text-muted-foreground">Discipline, daily</p>
          </div>
        </div>

        <form onSubmit={submit} className="card-elevated space-y-4 p-6">
          <div>
            <h2 className="text-[16px] font-semibold tracking-tight">Sign in</h2>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              Your own account — you tick your habits, your partner ticks theirs.
            </p>
          </div>

          <Field label="Email">
            <Input
              type="email"
              autoComplete="username"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </Field>

          <Field label="Password">
            <Input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </Field>

          {error ? (
            <p
              role="alert"
              className="rounded-xl bg-destructive/10 px-3 py-2.5 text-[12.5px] text-destructive"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={busy || !email || !password}>
            {busy ? <LoaderCircle className="animate-spin" /> : null}
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <p className="mt-4 text-center text-[12px] leading-relaxed text-muted-foreground">
          Accounts are created in Supabase — this app has no public sign-up,
          so only the two of you can get in.
        </p>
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
