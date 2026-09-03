import { useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Flame, MessageSquare, Pencil, XCircle } from "lucide-react";
import type { CommitmentStatus, PersonalCommitment } from "@/lib/typesCommitments";
import {
  CATEGORY_INFO,
  calculateCommitmentStreak,
  calculateWeeklyConsistency,
  useCommitments,
} from "@/lib/commitmentsStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Meter } from "@/components/common/Meter";
import { cn } from "@/lib/utils";

interface CommitmentCardProps {
  commitment: PersonalCommitment;
  focusDate: string;
  onEdit: (commitment: PersonalCommitment) => void;
}

export function CommitmentCard({ commitment, focusDate, onEdit }: CommitmentCardProps) {
  const logs = useCommitments((s) => s.logs);
  const logStatus = useCommitments((s) => s.logStatus);
  const removeLog = useCommitments((s) => s.removeLog);
  const toggleActive = useCommitments((s) => s.toggleActive);

  const [expanded, setExpanded] = useState(false);

  const currentLog = logs.find((l) => l.commitmentId === commitment.id && l.date === focusDate);
  const currentStatus = currentLog?.status;

  const streak = calculateCommitmentStreak(commitment.id, logs, focusDate);
  const weeklyRate = calculateWeeklyConsistency(commitment.id, logs, focusDate);

  const catInfo = CATEGORY_INFO[commitment.category];

  const handleStatusChange = (newStatus: CommitmentStatus) => {
    if (currentStatus === newStatus) {
      // Toggle off if clicked again
      removeLog(commitment.id, focusDate);
    } else {
      logStatus(
        commitment.id,
        focusDate,
        newStatus,
        currentLog?.note,
        currentLog?.failureReason,
        currentLog?.improvementAction
      );
      if (newStatus === "failed" || newStatus === "partial") {
        setExpanded(true);
      }
    }
  };

  const handleUpdateLogDetails = (field: "note" | "failureReason" | "improvementAction", value: string) => {
    logStatus(
      commitment.id,
      focusDate,
      currentStatus ?? "followed",
      field === "note" ? value : currentLog?.note,
      field === "failureReason" ? value : currentLog?.failureReason,
      field === "improvementAction" ? value : currentLog?.improvementAction
    );
  };

  return (
    <div
      className={cn(
        "rounded-2xl border bg-card transition-all shadow-sm",
        currentStatus === "followed"
          ? "border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/10"
          : currentStatus === "partial"
          ? "border-amber-500/30 bg-amber-500/5 dark:bg-amber-950/10"
          : currentStatus === "failed"
          ? "border-rose-500/30 bg-rose-500/5 dark:bg-rose-950/10"
          : "border-border hover:border-foreground/15",
        !commitment.active && "opacity-60 grayscale"
      )}
    >
      <div className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          {/* Header & Details */}
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl text-[20px]"
              style={{ background: `hsl(${catInfo.colorHue} / 0.15)` }}
              aria-hidden="true"
            >
              {catInfo.emoji}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-[15px] font-bold tracking-tight text-foreground">
                  {commitment.name}
                </h3>
                <Badge
                  variant="outline"
                  className="text-[11px]"
                  style={{
                    color: `hsl(${catInfo.colorHue})`,
                    borderColor: `hsl(${catInfo.colorHue} / 0.3)`,
                  }}
                >
                  {catInfo.label}
                </Badge>
                {streak > 0 ? (
                  <Badge variant="warning" className="gap-1 text-[11px]">
                    <Flame className="size-3" />
                    {streak}d streak
                  </Badge>
                ) : null}
              </div>

              {commitment.description ? (
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
                  {commitment.description}
                </p>
              ) : null}
            </div>
          </div>

          {/* Quick Edit & Actions */}
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onEdit(commitment)}
              aria-label="Edit commitment"
            >
              <Pencil className="size-3.5 text-muted-foreground" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setExpanded(!expanded)}
              aria-label={expanded ? "Collapse details" : "Expand details"}
            >
              {expanded ? (
                <ChevronUp className="size-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="size-4 text-muted-foreground" />
              )}
            </Button>
          </div>
        </div>

        {/* Status Selection & Metrics Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-3">
          {/* Status Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handleStatusChange("followed")}
              className={cn(
                "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-semibold transition-all focus-ring",
                currentStatus === "followed"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                  : "bg-muted/70 text-muted-foreground hover:bg-emerald-500/15 hover:text-emerald-600"
              )}
            >
              <CheckCircle2 className="size-3.5" />
              Followed
            </button>

            <button
              onClick={() => handleStatusChange("partial")}
              className={cn(
                "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-semibold transition-all focus-ring",
                currentStatus === "partial"
                  ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
                  : "bg-muted/70 text-muted-foreground hover:bg-amber-500/15 hover:text-amber-600"
              )}
            >
              <AlertCircle className="size-3.5" />
              Partially
            </button>

            <button
              onClick={() => handleStatusChange("failed")}
              className={cn(
                "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-semibold transition-all focus-ring",
                currentStatus === "failed"
                  ? "bg-rose-600 text-white shadow-md shadow-rose-600/20"
                  : "bg-muted/70 text-muted-foreground hover:bg-rose-500/15 hover:text-rose-600"
              )}
            >
              <XCircle className="size-3.5" />
              Failed
            </button>
          </div>

          {/* 7-Day Consistency Meter */}
          <div className="flex items-center gap-2 min-w-[140px]">
            <div className="flex-1">
              <div className="flex justify-between text-[11px] text-muted-foreground font-medium mb-1">
                <span>7-Day Rate</span>
                <span className="font-semibold text-foreground tnum">{weeklyRate}%</span>
              </div>
              <Meter value={weeklyRate / 100} hue={catInfo.colorHue} height={4} />
            </div>
          </div>
        </div>

        {/* Note Indicator Banner */}
        {currentLog?.note || currentLog?.failureReason || currentLog?.improvementAction ? (
          <div
            onClick={() => setExpanded(true)}
            className="mt-2.5 flex cursor-pointer items-center gap-2 rounded-xl bg-muted/40 px-3 py-1.5 text-[11.5px] text-muted-foreground hover:bg-muted/70"
          >
            <MessageSquare className="size-3.5 shrink-0 text-primary" />
            <span className="truncate">
              {currentLog.note || currentLog.failureReason || currentLog.improvementAction}
            </span>
          </div>
        ) : null}
      </div>

      {/* Expanded Reflection & Note Inputs */}
      {expanded ? (
        <div className="border-t border-border bg-muted/20 p-4 space-y-3.5 rounded-b-2xl">
          <h4 className="text-[12.5px] font-bold text-foreground flex items-center gap-1.5">
            <MessageSquare className="size-3.5 text-primary" /> Daily Reflection & Learning
          </h4>

          {/* Failure Reason */}
          {currentStatus === "failed" || currentStatus === "partial" ? (
            <div className="space-y-1">
              <label className="text-[11.5px] font-semibold text-rose-600 dark:text-rose-400">
                Reason for failure / lapse (What happened?)
              </label>
              <textarea
                rows={2}
                placeholder="Identify the trigger, emotional state, or context that led to the lapse..."
                value={currentLog?.failureReason ?? ""}
                onChange={(e) => handleUpdateLogDetails("failureReason", e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-[12.5px] focus-ring"
              />
            </div>
          ) : null}

          {/* Improvement Action */}
          <div className="space-y-1">
            <label className="text-[11.5px] font-semibold text-emerald-600 dark:text-emerald-400">
              What will I do differently next time?
            </label>
            <textarea
              rows={2}
              placeholder="Concrete strategy, pause technique, or boundary reminder for tomorrow..."
              value={currentLog?.improvementAction ?? ""}
              onChange={(e) => handleUpdateLogDetails("improvementAction", e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-[12.5px] focus-ring"
            />
          </div>

          {/* General Notes */}
          <div className="space-y-1">
            <label className="text-[11.5px] font-semibold text-muted-foreground">
              General Reflection / Context Note
            </label>
            <input
              type="text"
              placeholder="Any additional thoughts or feelings about today..."
              value={currentLog?.note ?? ""}
              onChange={(e) => handleUpdateLogDetails("note", e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-[12.5px] focus-ring"
            />
          </div>

          <div className="flex justify-end pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => toggleActive(commitment.id)}
              className="text-[11.5px] text-muted-foreground hover:text-foreground"
            >
              {commitment.active ? "Archive Commitment" : "Re-activate Commitment"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
