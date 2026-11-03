import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Flame,
  Lock,
  Plus,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import type { CommitmentCategory, PersonalCommitment } from "@/lib/typesCommitments";
import { useCurrentProfile } from "@/lib/store";
import {
  CATEGORY_INFO,
  calculateCommitmentStreak,
  calculateWeeklyConsistency,
  useCommitments,
} from "@/lib/commitmentsStore";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CommitmentCard } from "./CommitmentCard";
import { CommitmentDialog } from "./CommitmentDialog";
import { DailyReflectionDialog } from "./DailyReflectionDialog";

interface PersonalCommitmentsSectionProps {
  focusDate: string;
}

export function PersonalCommitmentsSection({ focusDate }: PersonalCommitmentsSectionProps) {
  const commitments = useCommitments((s) => s.commitments);
  const logs = useCommitments((s) => s.logs);
  const reflections = useCommitments((s) => s.reflections);
  const ownerId = useCommitments((s) => s.ownerId);
  const bindUser = useCommitments((s) => s.bindUser);
  const me = useCurrentProfile();

  // These notes never leave the device, but they still belong to one person.
  useEffect(() => {
    bindUser(me.id);
  }, [bindUser, me.id]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCommitment, setEditingCommitment] = useState<PersonalCommitment | undefined>();

  const [reflectionDialogOpen, setReflectionDialogOpen] = useState(false);
  const [filterActive, setFilterActive] = useState<"all" | "active" | "archived">("active");

  const todayReflection = reflections.find((r) => r.date === focusDate);

  const filteredCommitments = useMemo(() => {
    if (filterActive === "active") return commitments.filter((c) => c.active);
    if (filterActive === "archived") return commitments.filter((c) => !c.active);
    return commitments;
  }, [commitments, filterActive]);

  // Analytics computation
  const activeList = useMemo(() => commitments.filter((c) => c.active), [commitments]);

  const todayLogs = useMemo(
    () => logs.filter((l) => l.date === focusDate),
    [logs, focusDate]
  );

  const followedCount = todayLogs.filter((l) => l.status === "followed").length;
  const partialCount = todayLogs.filter((l) => l.status === "partial").length;
  const failedCount = todayLogs.filter((l) => l.status === "failed").length;

  const averageWeeklyRate = useMemo(() => {
    if (activeList.length === 0) return 0;
    const total = activeList.reduce(
      (sum, c) => sum + calculateWeeklyConsistency(c.id, logs, focusDate),
      0
    );
    return Math.round(total / activeList.length);
  }, [activeList, logs, focusDate]);

  const topStreaks = useMemo(() => {
    return activeList
      .map((c) => ({
        commitment: c,
        streak: calculateCommitmentStreak(c.id, logs, focusDate),
      }))
      .filter((x) => x.streak > 0)
      .sort((a, b) => b.streak - a.streak)
      .slice(0, 3);
  }, [activeList, logs, focusDate]);

  const areasNeedingImprovement = useMemo(() => {
    return activeList
      .map((c) => ({
        commitment: c,
        rate: calculateWeeklyConsistency(c.id, logs, focusDate),
        failures: logs.filter((l) => l.commitmentId === c.id && l.status === "failed").length,
      }))
      .filter((x) => x.rate < 80 || x.failures > 0)
      .sort((a, b) => a.rate - b.rate)
      .slice(0, 3);
  }, [activeList, logs, focusDate]);

  const openNew = () => {
    setEditingCommitment(undefined);
    setDialogOpen(true);
  };

  const openEdit = (c: PersonalCommitment) => {
    setEditingCommitment(c);
    setDialogOpen(true);
  };

  // Show nothing until this participant's own blob is the loaded one.
  if (ownerId !== me.id) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px]">
              Personal Commitments
            </h1>
            <Badge variant="outline" className="gap-1 text-[11px] text-muted-foreground border-border">
              <Lock className="size-3" /> Private
            </Badge>
          </div>
          <p className="mt-0.5 text-[13px] text-muted-foreground max-w-[640px]">
            Personal behavioral accountability dashboard for self-improvement, emotional maturity, boundary respect, and building lasting trust.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReflectionDialogOpen(true)}
            className="gap-1.5"
          >
            <BookOpen className="size-4" /> Reflection Journal
          </Button>
          <Button size="sm" onClick={openNew} className="gap-1.5">
            <Plus className="size-4" /> New Commitment
          </Button>
        </div>
      </header>

      {/* Summary Widgets Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Widget 1: Today's Logged Progress */}
        <Card className="rounded-2xl border-border bg-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-muted-foreground">Today's Logged</span>
              <Calendar className="size-4 text-primary" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-[24px] font-bold tnum text-foreground">
                {followedCount}/{activeList.length}
              </span>
              <span className="text-[12px] text-muted-foreground">followed</span>
            </div>
            <div className="mt-2 flex items-center gap-2 text-[11px]">
              {partialCount > 0 ? (
                <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-bold text-amber-600 dark:text-amber-400">
                  {partialCount} partial
                </span>
              ) : null}
              {failedCount > 0 ? (
                <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 font-bold text-rose-600 dark:text-rose-400">
                  {failedCount} failed
                </span>
              ) : null}
              {partialCount === 0 && failedCount === 0 ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">100% clean day</span>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* Widget 2: Weekly Consistency Rate */}
        <Card className="rounded-2xl border-border bg-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-muted-foreground">7-Day Consistency</span>
              <TrendingUp className="size-4 text-emerald-500" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-[24px] font-bold tnum text-foreground">
                {averageWeeklyRate}%
              </span>
              <span className="text-[12px] text-muted-foreground">average</span>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Based on active personal commitments over 7 days
            </p>
          </CardContent>
        </Card>

        {/* Widget 3: Active Streaks */}
        <Card className="rounded-2xl border-border bg-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-muted-foreground">Top Active Streaks</span>
              <Flame className="size-4 text-amber-500" />
            </div>
            {topStreaks.length > 0 ? (
              <div className="mt-2 space-y-1">
                {topStreaks.map(({ commitment, streak }) => (
                  <div key={commitment.id} className="flex items-center justify-between text-[11.5px]">
                    <span className="truncate text-foreground font-medium max-w-[140px]">
                      {commitment.name}
                    </span>
                    <Badge variant="warning" className="text-[10px] py-0 px-1.5">
                      {streak}d
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[11.5px] text-muted-foreground">
                Log commitments to build unbroken streaks!
              </p>
            )}
          </CardContent>
        </Card>

        {/* Widget 4: Focus & Improvement Needed */}
        <Card className="rounded-2xl border-border bg-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-muted-foreground">Focus & Growth</span>
              <AlertTriangle className="size-4 text-amber-500" />
            </div>
            {areasNeedingImprovement.length > 0 ? (
              <div className="mt-2 space-y-1">
                {areasNeedingImprovement.map(({ commitment, rate }) => (
                  <div key={commitment.id} className="flex items-center justify-between text-[11.5px]">
                    <span className="truncate text-foreground font-medium max-w-[130px]">
                      {commitment.name}
                    </span>
                    <span className="text-amber-600 dark:text-amber-400 font-bold tnum">
                      {rate}% rate
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[11.5px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                <ShieldCheck className="size-4" /> Strong consistency across all commitments!
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Daily Reflection Journal Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-secondary text-foreground">
            <BookOpen className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[14px] font-bold text-foreground">
                Daily Self-Reflection Journal
              </h3>
              {todayReflection ? (
                <Badge variant="success" className="text-[10px]">
                  ✓ Logged for {focusDate}
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px]">
                  Pending today
                </Badge>
              )}
            </div>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Answer 7 guided prompts on boundaries, anger control, emotional maturity, and routine.
            </p>
          </div>
        </div>

        <Button
          variant={todayReflection ? "outline" : "default"}
          size="sm"
          onClick={() => setReflectionDialogOpen(true)}
        >
          {todayReflection ? "View Reflection Entry" : "Start Daily Reflection"}
        </Button>
      </div>

      {/* Commitments Grouped by Categories */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-[16px] font-bold tracking-tight text-foreground">
            Personal Behavioral Commitments
          </h3>
          <div className="flex items-center gap-1 rounded-xl bg-muted p-1 text-[11.5px]">
            <button
              onClick={() => setFilterActive("active")}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${
                filterActive === "active" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              Active ({commitments.filter((c) => c.active).length})
            </button>
            <button
              onClick={() => setFilterActive("archived")}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${
                filterActive === "archived" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              Archived ({commitments.filter((c) => !c.active).length})
            </button>
            <button
              onClick={() => setFilterActive("all")}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${
                filterActive === "all" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              All ({commitments.length})
            </button>
          </div>
        </div>

        {(["boundaries", "emotional", "routine", "growth"] as CommitmentCategory[]).map((cat) => {
          const catInfo = CATEGORY_INFO[cat];
          const categoryCommitments = filteredCommitments.filter((c) => c.category === cat);

          if (categoryCommitments.length === 0 && filterActive !== "all") return null;

          return (
            <div key={cat} className="space-y-3">
              <div className="flex items-center gap-2 border-b border-border/60 pb-2">
                <span className="text-[20px]">{catInfo.emoji}</span>
                <div>
                  <h4 className="text-[14.5px] font-bold text-foreground">{catInfo.label}</h4>
                  <p className="text-[11.5px] text-muted-foreground">{catInfo.description}</p>
                </div>
              </div>

              {categoryCommitments.length === 0 ? (
                <p className="text-[12px] text-muted-foreground italic py-2">
                  No commitments in this category.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3.5">
                  {categoryCommitments.map((item) => (
                    <CommitmentCard
                      key={item.id}
                      commitment={item}
                      focusDate={focusDate}
                      onEdit={openEdit}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Dialog Modals */}
      <CommitmentDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        commitment={editingCommitment}
      />

      <DailyReflectionDialog
        open={reflectionDialogOpen}
        onOpenChange={setReflectionDialogOpen}
        focusDate={focusDate}
      />
    </div>
  );
}
