import { useEffect, useState } from "react";
import { CalendarRange, Check, Flame, LayoutGrid, ListChecks, LogOut, Medal, MoreHorizontal, Rocket, ShieldCheck, Trophy, UserRound, Users2, Utensils, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ROUTES, type Route } from "@/lib/useRoute";
import { useAllProfiles, useApp, useCurrentProfile, useIsAdmin } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { Avatar } from "@/components/common/Avatar";
import { cn } from "@/lib/utils";

const NAV: Record<Route, { label: string; short: string; icon: LucideIcon }> = {
  today: { label: "Today", short: "Today", icon: LayoutGrid },
  challenge: { label: "Project 30", short: "P30", icon: Rocket },
  badges: { label: "Badges & Points", short: "Badges", icon: Medal },
  leaderboard: { label: "Leaderboard", short: "Ranks", icon: Trophy },
  calories: { label: "Calories", short: "Calories", icon: Utensils },
  tracker: { label: "Monthly Tracker", short: "Tracker", icon: CalendarRange },
  habits: { label: "Habits", short: "Habits", icon: ListChecks },
  progress: { label: "Progress", short: "Progress", icon: Flame },
  together: { label: "Together", short: "Together", icon: Users2 },
  goals: { label: "Goals", short: "Goals", icon: Trophy },
  profile: { label: "Profile & Community", short: "Profile", icon: UserRound },
  admin: { label: "Cohort admin", short: "Admin", icon: ShieldCheck },
};

/** Nav entries only an admin should ever see. */
const ADMIN_ONLY: Route[] = ["admin"];

/** Pages with their own slot in the phone bar. Everything else lives under "More". */
const MOBILE_MAIN: Route[] = ["today", "leaderboard", "calories"];

/** One slot in the phone bar: icon over an uppercase label. */
function BarButton({ route, active, onClick }: { route: Route; active: boolean; onClick: () => void }) {
  const { short, icon: Icon } = NAV[route];
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-col items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.08em] transition-colors focus-ring",
        active ? "text-primary" : "text-muted-foreground",
      )}
    >
      <Icon className="size-[22px]" />
      {short}
    </button>
  );
}

export function AppShell({
  route,
  navigate,
  children,
}: {
  route: Route;
  navigate: (r: Route) => void;
  children: React.ReactNode;
}) {
  const [moreOpen, setMoreOpen] = useState(false);

  // Escape closes the "More" sheet, like any dialog.
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const currentUserId = useApp((s) => s.currentUserId);
  const setUser = useApp((s) => s.setUser);
  const signOut = useAuth((s) => s.signOut);

  // Signed in against Supabase you are one fixed person and cannot act as
  // another — the database would reject the write anyway. Without a backend the
  // switcher is how you preview the demo cohort on a single device.
  const authed = isSupabaseConfigured();
  const me = useCurrentProfile();
  const isAdmin = useIsAdmin();
  const profiles = useAllProfiles();
  const visibleRoutes = ROUTES.filter((r) => !ADMIN_ONLY.includes(r) || isAdmin);
  const moreRoutes = visibleRoutes.filter((r) => !MOBILE_MAIN.includes(r) && r !== "challenge");
  const moreActive = moreRoutes.includes(route);
  const goTo = (r: Route) => {
    setMoreOpen(false);
    navigate(r);
  };
  const encouragements = useApp((s) => s.data.encouragements);
  const hasUnreadTogether = encouragements.some(
    (e) => e.toUserId === currentUserId && e.read === false,
  );

  return (
    <div className="min-h-dvh bg-background">
      {/* ---------------------------------------------------------------- */}
      {/* Desktop rail                                                      */}
      {/* ---------------------------------------------------------------- */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-border bg-card/40 px-4 py-6 lg:flex">
        <div className="flex items-center gap-2.5 px-2">
          <div className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Flame className="size-[18px]" />
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-bold tracking-tight">Project 30</div>
            <div className="text-[11px] text-muted-foreground">30 days · make yourself proud</div>
          </div>
        </div>

        <nav className="mt-8 space-y-1">
          {visibleRoutes.map((r) => {
            const { label, icon: Icon } = NAV[r];
            const active = route === r;
            const hasUnread = r === "together" && hasUnreadTogether;
            return (
              <button
                key={r}
                onClick={() => navigate(r)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-ring",
                  active
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
              >
                <Icon className={cn("size-[17px]", active && "text-primary")} />
                <span className="flex-1 text-left">{label}</span>
                {hasUnread ? (
                  <span className="size-2 rounded-full bg-primary" aria-label="Unread message" />
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3">
          {authed ? (
            <div className="rounded-xl border border-border p-2">
              <a
                href="#/profile"
                className="flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-accent/60 focus-ring"
              >
                <Avatar user={me} size={26} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{me.shortName}</span>
              </a>
              <button
                onClick={() => void signOut()}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-ring"
              >
                <LogOut className="size-[15px]" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-border p-2">
              <div className="px-1.5 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Viewing as
              </div>
              {profiles.map((u) => (
                <button
                  key={u.id}
                  onClick={() => setUser(u.id)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm transition-colors focus-ring",
                    currentUserId === u.id ? "bg-secondary font-medium" : "hover:bg-accent/60",
                  )}
                >
                  <Avatar user={u} size={26} />
                  <span className="truncate">{u.shortName}</span>
                </button>
              ))}
            </div>
          )}

        </div>
      </aside>

      {/* ---------------------------------------------------------------- */}
      {/* Mobile / tablet top bar                                           */}
      {/* ---------------------------------------------------------------- */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Flame className="size-[15px]" />
            </div>
            <span className="text-[14px] font-black uppercase tracking-[0.08em]">Project 30</span>
          </div>

          <div className="flex items-center gap-1.5">
            {authed ? (
              <a href="#/profile" aria-label="My profile" className="rounded-full focus-ring">
                <Avatar user={me} size={30} />
              </a>
            ) : (
              /* Two users only, so a straight toggle beats a dropdown. */
              <div className="flex items-center gap-1 rounded-full bg-secondary p-1">
                {profiles.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => setUser(u.id)}
                    aria-label={`View as ${u.name}`}
                    aria-pressed={currentUserId === u.id}
                    className={cn(
                      "rounded-full transition-opacity focus-ring",
                      currentUserId === u.id ? "opacity-100" : "opacity-35",
                    )}
                  >
                    <Avatar user={u} size={26} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ---------------------------------------------------------------- */}
      {/* Content                                                           */}
      {/* ---------------------------------------------------------------- */}
      <main className="lg:pl-[248px]">
        <div className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-5 sm:px-6 lg:pb-16 lg:pt-9">
          {children}
        </div>
      </main>

      {/* ---------------------------------------------------------------- */}
      {/* Mobile bottom bar — thumb-reachable, the primary nav on phones     */}
      {/* ---------------------------------------------------------------- */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-[68px] max-w-[520px] grid-cols-[1fr_1fr_84px_1fr_1fr]">
          {(["today", "leaderboard"] as Route[]).map((r) => (
            <BarButton key={r} route={r} active={route === r} onClick={() => goTo(r)} />
          ))}

          <button
            onClick={() => goTo("challenge")}
            aria-label="Check in"
            aria-current={route === "challenge" ? "page" : undefined}
            className="relative grid place-items-center focus-ring"
          >
            <span
              className={cn(
                "absolute -top-4 grid size-[60px] place-items-center rounded-full bg-primary text-primary-foreground",
                "shadow-[0_0_0_6px_hsl(var(--background)),0_8px_22px_hsl(var(--primary)/0.3)] transition-transform active:scale-95",
              )}
            >
              <Check className="size-7" strokeWidth={3} />
            </span>
            <span className="mt-7 text-[10px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
              Check in
            </span>
          </button>

          <BarButton route="calories" active={route === "calories"} onClick={() => goTo("calories")} />

          <button
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            className={cn(
              "relative flex flex-col items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.08em] transition-colors focus-ring",
              moreActive ? "text-primary" : "text-muted-foreground",
            )}
          >
            <div className="relative">
              <MoreHorizontal className="size-[22px]" />
              {hasUnreadTogether ? (
                <span className="absolute -right-1 -top-0.5 size-2 rounded-full bg-primary" />
              ) : null}
            </div>
            More
          </button>
        </div>
      </nav>

      {/* "More": every page that does not have its own slot in the bar. */}
      {moreOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="More pages">
          <button
            className="absolute inset-0 bg-black/70"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[520px] rounded-t-3xl border-t border-border bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">More</span>
              <button
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-accent focus-ring"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {moreRoutes.map((r) => {
                const { label, icon: Icon } = NAV[r];
                const active = route === r;
                const hasUnread = r === "together" && hasUnreadTogether;
                return (
                  <button
                    key={r}
                    onClick={() => goTo(r)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex min-h-[84px] flex-col items-start justify-between rounded-2xl border p-3 text-left transition-colors focus-ring",
                      active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary",
                    )}
                  >
                    <Icon className="size-[22px]" />
                    <span className="text-[12px] font-extrabold uppercase leading-tight tracking-[0.04em]">{label}</span>
                    {hasUnread ? <span className="absolute right-3 top-3 size-2 rounded-full bg-primary" /> : null}
                  </button>
                );
              })}
            </div>
            {authed ? (
              <button
                onClick={() => void signOut()}
                className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-border text-[13px] font-bold uppercase tracking-[0.06em] text-muted-foreground hover:bg-accent focus-ring"
              >
                <LogOut className="size-4" /> Sign out
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
