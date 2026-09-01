import { Suspense, lazy, useEffect } from "react";
import { useApp } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { SignIn, Unprovisioned } from "@/pages/SignIn";
import { useRoute } from "@/lib/useRoute";
import { AppShell } from "@/components/layout/AppShell";
import { Today } from "@/pages/Today";
import { Tracker } from "@/pages/Tracker";
import { Habits } from "@/pages/Habits";

// Recharts is only needed on these two screens, so they load on demand —
// it keeps the first paint (Today) small on a phone connection.
const Progress = lazy(() => import("@/pages/Progress").then((m) => ({ default: m.Progress })));
const Together = lazy(() => import("@/pages/Together").then((m) => ({ default: m.Together })));
const Gallery = lazy(() => import("@/pages/Gallery").then((m) => ({ default: m.Gallery })));
const Goals = lazy(() => import("@/pages/Goals").then((m) => ({ default: m.Goals })));
import { TooltipProvider } from "@/components/ui/tooltip";

function Loading({ label }: { label?: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="text-center">
        <div className="mx-auto size-8 animate-spin rounded-full border-2 border-muted border-t-primary" />
        {label ? <p className="mt-3 text-[13px] text-muted-foreground">{label}</p> : null}
      </div>
    </div>
  );
}

export default function App() {
  const [route, navigate] = useRoute();
  const ready = useApp((s) => s.ready);
  const init = useApp((s) => s.init);
  const setUser = useApp((s) => s.setUser);

  const authStatus = useAuth((s) => s.status);
  const authUserId = useAuth((s) => s.userId);
  const initAuth = useAuth((s) => s.init);

  useEffect(() => {
    void initAuth();
  }, [initAuth]);

  // You are always yourself. Without a backend there is nothing to enforce, so
  // the switcher stays; signed in, the identity is the account you logged into.
  useEffect(() => {
    if (authUserId) setUser(authUserId);
  }, [authUserId, setUser]);

  // Loading data before sign-in would just hit the RLS policies and come back
  // empty, so it waits.
  useEffect(() => {
    if (authStatus === "signed-in") void init();
  }, [authStatus, init]);

  if (authStatus === "loading") return <Loading label="Checking your session…" />;
  if (authStatus === "signed-out") return <SignIn />;
  if (authStatus === "unprovisioned") return <Unprovisioned />;

  return (
    <TooltipProvider delayDuration={250}>
      <AppShell route={route} navigate={navigate}>
        {!ready ? (
          <Loading label="Loading your tracker…" />
        ) : route === "today" ? (
          <Today navigate={navigate} />
        ) : route === "tracker" ? (
          <Tracker />
        ) : route === "habits" ? (
          <Habits />
        ) : route === "progress" ? (
          <Suspense fallback={<Loading />}>
            <Progress />
          </Suspense>
        ) : route === "together" ? (
          <Suspense fallback={<Loading />}>
            <Together />
          </Suspense>
        ) : route === "gallery" ? (
          <Suspense fallback={<Loading />}>
            <Gallery />
          </Suspense>
        ) : (
          <Suspense fallback={<Loading />}>
            <Goals />
          </Suspense>
        )}
      </AppShell>
    </TooltipProvider>
  );
}
