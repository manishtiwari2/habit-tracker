import { Suspense, lazy, useEffect } from "react";
import { useApp } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { SignIn } from "@/pages/SignIn";
import { ChooseLevel } from "@/pages/ChooseLevel";
import { useRoute } from "@/lib/useRoute";
import { AppShell } from "@/components/layout/AppShell";
import { Today } from "@/pages/Today";
import { Tracker } from "@/pages/Tracker";
import { Habits } from "@/pages/Habits";

// Recharts is only needed on these two screens, so they load on demand —
// it keeps the first paint (Today) small on a phone connection.
const Progress = lazy(() => import("@/pages/Progress").then((m) => ({ default: m.Progress })));
const Together = lazy(() => import("@/pages/Together").then((m) => ({ default: m.Together })));
const Goals = lazy(() => import("@/pages/Goals").then((m) => ({ default: m.Goals })));
const Challenge = lazy(() => import("@/pages/Challenge").then((m) => ({ default: m.Challenge })));
const Badges = lazy(() => import("@/pages/Badges").then((m) => ({ default: m.Badges })));
const Leaderboard = lazy(() => import("@/pages/Leaderboard").then((m) => ({ default: m.Leaderboard })));
const Profile = lazy(() => import("@/pages/Profile").then((m) => ({ default: m.Profile })));
const Calories = lazy(() => import("@/pages/Calories").then((m) => ({ default: m.Calories })));
const Admin = lazy(() => import("@/pages/Admin").then((m) => ({ default: m.Admin })));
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
  const needsLevel = useAuth((s) => s.needsLevel);

  useEffect(() => {
    void initAuth();
  }, [initAuth]);

  // You are always yourself: the signed-in account drives the current user.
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

  // A Google user has no level yet. Wait for their profile to load, then ask once.
  if (needsLevel) return ready ? <ChooseLevel /> : <Loading label="Loading your tracker…" />;

  return (
    <TooltipProvider delayDuration={250}>
      <AppShell route={route} navigate={navigate}>
        {!ready ? (
          <Loading label="Loading your tracker…" />
        ) : route === "today" ? (
          <Today navigate={navigate} />
        ) : route === "challenge" ? (
          <Suspense fallback={<Loading />}>
            <Challenge />
          </Suspense>
        ) : route === "badges" ? (
          <Suspense fallback={<Loading />}>
            <Badges />
          </Suspense>
        ) : route === "leaderboard" ? (
          <Suspense fallback={<Loading />}>
            <Leaderboard />
          </Suspense>
        ) : route === "profile" ? (
          <Suspense fallback={<Loading />}>
            <Profile />
          </Suspense>
        ) : route === "calories" ? (
          <Suspense fallback={<Loading />}>
            <Calories />
          </Suspense>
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
        ) : route === "goals" ? (
          <Suspense fallback={<Loading />}>
            <Goals />
          </Suspense>
        ) : (
          <Suspense fallback={<Loading />}>
            <Admin />
          </Suspense>
        )}
      </AppShell>
    </TooltipProvider>
  );
}
