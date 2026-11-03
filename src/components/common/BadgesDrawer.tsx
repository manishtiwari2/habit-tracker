import { useState } from "react";
import { Award, Camera, Flame, Heart, Smile, Target, Trophy, Zap } from "lucide-react";
import confetti from "canvas-confetti";
import { ACHIEVEMENTS, evaluateUserBadges } from "@/lib/badges";
import { useApp, useCurrentProfile, useBuddy } from "@/lib/store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const ICON_MAP: Record<string, any> = {
  Flame,
  Zap,
  Trophy,
  Award,
  Heart,
  Camera,
  Smile,
  Target,
};

export function triggerConfetti() {
  try {
    void confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
      colors: ["#f59e0b", "#ec4899", "#3b82f6", "#10b981", "#8b5cf6"],
    });
  } catch {
    /* ignore fallback */
  }
}

export function BadgesDrawer() {
  const [open, setOpen] = useState(false);
  const data = useApp((s) => s.data);
  const currentUserId = useApp((s) => s.currentUserId);
  const me = useCurrentProfile();
  const buddy = useBuddy();

  const meHue = `hsl(var(${me.accentVar}))`;
  const buddyHue = buddy ? `hsl(var(${buddy.accentVar}))` : meHue;

  const myUnlocked = evaluateUserBadges(data, currentUserId);
  const buddyUnlocked = buddy ? evaluateUserBadges(data, buddy.id) : [];

  const handleOpen = () => {
    setOpen(true);
    triggerConfetti();
  };

  return (
    <>
      <button
        onClick={handleOpen}
        className="flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-[12px] font-semibold text-primary transition-all hover:bg-primary/20 hover:scale-105 focus-ring"
      >
        <Trophy className="size-3.5" />
        <span>
          {myUnlocked.length}/{ACHIEVEMENTS.length} Badges
        </span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[540px] max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[18px]">
              <Trophy className="size-5 text-primary" /> Achievement Hall
            </DialogTitle>
            <DialogDescription>
              Earn badges as you build consistent discipline and hit major milestones.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {/* Progress summary header */}
            <div className={`grid ${buddy ? "grid-cols-2" : "grid-cols-1"} gap-3 rounded-2xl bg-muted/50 p-3.5`}>
              <div className="flex items-center gap-2.5">
                <div
                  className="grid size-9 place-items-center rounded-xl font-bold"
                  style={{ backgroundColor: `color-mix(in srgb, ${meHue} 20%, transparent)`, color: meHue }}
                >
                  {myUnlocked.length}
                </div>
                <div>
                  <span className="block text-[12.5px] font-bold text-foreground">
                    {me.shortName}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {myUnlocked.length} Badges Unlocked
                  </span>
                </div>
              </div>

              {buddy ? (
                <div className="flex items-center gap-2.5">
                  <div
                    className="grid size-9 place-items-center rounded-xl font-bold"
                    style={{ backgroundColor: `color-mix(in srgb, ${buddyHue} 20%, transparent)`, color: buddyHue }}
                  >
                    {buddyUnlocked.length}
                  </div>
                  <div>
                    <span className="block text-[12.5px] font-bold text-foreground">
                      {buddy.shortName}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {buddyUnlocked.length} Badges Unlocked
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Badges Grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ACHIEVEMENTS.map((badge) => {
                const IconComponent = ICON_MAP[badge.iconName] || Trophy;
                const isUnlockedByMe = myUnlocked.includes(badge.id);
                const isUnlockedByBuddy = buddy ? buddyUnlocked.includes(badge.id) : false;

                return (
                  <div
                    key={badge.id}
                    className={`relative flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                      isUnlockedByMe
                        ? "border-primary/40 bg-card shadow-sm"
                        : "border-border/60 bg-muted/20 opacity-75"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`grid size-10 shrink-0 place-items-center rounded-2xl ${
                          isUnlockedByMe
                            ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <IconComponent className="size-5" />
                      </div>
                      <div>
                        <h4 className="text-[13.5px] font-bold text-foreground">{badge.title}</h4>
                        <p className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">
                          {badge.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between border-t border-border/40 pt-2.5 text-[10.5px]">
                      <span className={isUnlockedByMe ? "font-semibold text-primary" : "text-muted-foreground"}>
                        {isUnlockedByMe ? "Unlocked ✓" : "In progress"}
                      </span>
                      <div className="flex items-center gap-1">
                        {isUnlockedByMe ? (
                          <span
                            className="rounded-full px-2 py-0.5 font-bold"
                            style={{ backgroundColor: `color-mix(in srgb, ${meHue} 20%, transparent)`, color: meHue }}
                          >
                            {me.shortName}
                          </span>
                        ) : null}
                        {isUnlockedByBuddy && buddy ? (
                          <span
                            className="rounded-full px-2 py-0.5 font-bold"
                            style={{ backgroundColor: `color-mix(in srgb, ${buddyHue} 20%, transparent)`, color: buddyHue }}
                          >
                            {buddy.shortName}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
