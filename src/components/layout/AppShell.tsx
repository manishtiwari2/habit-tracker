import { CalendarRange, Flame, Image, LayoutGrid, ListChecks, LogOut, Moon, Sun, Trophy, Users2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ROUTES, type Route } from "@/lib/useRoute";
import { useTheme } from "@/lib/useTheme";
import { useApp } from "@/lib/store";
import { USERS, USER_LIST } from "@/lib/seed";
import { useAuth } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { Avatar } from "@/components/common/Avatar";
import { cn } from "@/lib/utils";

const NAV: Record<Route, { label: string; short: string; icon: LucideIcon }> = {
  today: { label: "Today", short: "Today", icon: LayoutGrid },
  tracker: { label: "Monthly Tracker", short: "Tracker", icon: CalendarRange },
  habits: { label: "Habits", short: "Habits", icon: ListChecks },
  progress: { label: "Progress", short: "Progress", icon: Flame },
  together: { label: "Together", short: "Together", icon: Users2 },
  gallery: { label: "Gallery", short: "Gallery", icon: Image },
  goals: { label: "Goals", short: "Goals", icon: Trophy },
};

export function AppShell({
  route,
  navigate,
  children,
}: {
  route: Route;
  navigate: (r: Route) => void;
  children: React.ReactNode;
}) {
  const [theme, toggleTheme] = useTheme();
  const currentUserId = useApp((s) => s.currentUserId);
  const setUser = useApp((s) => s.setUser);
  const signOut = useAuth((s) => s.signOut);

  // Signed in against Supabase you are one fixed person and cannot act as the
  // other — the database would reject the write anyway. Without a backend the
  // switcher is how you look at both sides of a single-device demo.
  const authed = isSupabaseConfigured();
  const me = USERS[currentUserId];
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
            <div className="text-[15px] font-bold tracking-tight">Habit OS</div>
            <div className="text-[11px] text-muted-foreground">Discipline, daily</div>
          </div>
        </div>

        <nav className="mt-8 space-y-1">
          {ROUTES.map((r) => {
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
              <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
                <Avatar user={me} size={26} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{me.shortName}</span>
              </div>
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
              {USER_LIST.map((u) => (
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

          <button
            onClick={toggleTheme}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-ring"
          >
            {theme === "dark" ? <Moon className="size-[17px]" /> : <Sun className="size-[17px]" />}
            {theme === "dark" ? "Dark" : "Light"} mode
          </button>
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
            <span className="text-[15px] font-bold tracking-tight">Habit OS</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent focus-ring"
            >
              {theme === "dark" ? <Moon className="size-[17px]" /> : <Sun className="size-[17px]" />}
            </button>
            {authed ? (
              <>
                <Avatar user={me} size={28} />
                <button
                  onClick={() => void signOut()}
                  aria-label="Sign out"
                  className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent focus-ring"
                >
                  <LogOut className="size-[17px]" />
                </button>
              </>
            ) : (
              /* Two users only, so a straight toggle beats a dropdown. */
              <div className="flex items-center gap-1 rounded-full bg-secondary p-1">
                {USER_LIST.map((u) => (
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
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-7">
          {ROUTES.map((r) => {
            const { short, icon: Icon } = NAV[r];
            const active = route === r;
            const hasUnread = r === "together" && hasUnreadTogether;
            return (
              <button
                key={r}
                onClick={() => navigate(r)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <div className="relative">
                  <Icon className="size-[19px]" />
                  {hasUnread ? (
                    <span className="absolute -right-1 -top-0.5 size-2 rounded-full bg-primary" />
                  ) : null}
                </div>
                {short}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
