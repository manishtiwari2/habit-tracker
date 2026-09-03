import { useEffect, useState } from "react";
import { BookOpen, Calendar, Check, History, Sparkles, X } from "lucide-react";
import type { ReflectionAnswers } from "@/lib/typesCommitments";
import { useCommitments } from "@/lib/commitmentsStore";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DailyReflectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  focusDate: string;
}

export function DailyReflectionDialog({ open, onOpenChange, focusDate }: DailyReflectionDialogProps) {
  const reflections = useCommitments((s) => s.reflections);
  const saveReflection = useCommitments((s) => s.saveReflection);

  const [activeTab, setActiveTab] = useState<"today" | "history">("today");
  const [selectedDate, setSelectedDate] = useState(focusDate);

  const [boundaries, setBoundaries] = useState<boolean | null>(null);
  const [emotional, setEmotional] = useState<boolean | null>(null);
  const [proud, setProud] = useState<boolean | null>(null);
  const [routine, setRoutine] = useState<boolean | null>(null);
  const [commitmentsBroke, setCommitmentsBroke] = useState<boolean | null>(null);
  const [trigger, setTrigger] = useState("");
  const [improvementTomorrow, setImprovementTomorrow] = useState("");

  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setSelectedDate(focusDate);
  }, [focusDate, open]);

  useEffect(() => {
    const existing = reflections.find((r) => r.date === selectedDate);
    if (existing?.answers) {
      setBoundaries(existing.answers.boundaries ?? null);
      setEmotional(existing.answers.emotional ?? null);
      setProud(existing.answers.proud ?? null);
      setRoutine(existing.answers.routine ?? null);
      setCommitmentsBroke(existing.answers.commitmentsBroke ?? null);
      setTrigger(existing.answers.trigger ?? "");
      setImprovementTomorrow(existing.answers.improvementTomorrow ?? "");
    } else {
      setBoundaries(null);
      setEmotional(null);
      setProud(null);
      setRoutine(null);
      setCommitmentsBroke(null);
      setTrigger("");
      setImprovementTomorrow("");
    }
    setSavedSuccess(false);
  }, [selectedDate, reflections, open]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const answers: ReflectionAnswers = {
      boundaries,
      emotional,
      proud,
      routine,
      commitmentsBroke,
      trigger: trigger.trim(),
      improvementTomorrow: improvementTomorrow.trim(),
    };

    saveReflection(selectedDate, answers);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onOpenChange(false);
    }, 1000);
  };

  const renderYesNoQuestion = (
    label: string,
    value: boolean | null,
    onChange: (v: boolean) => void,
    invertColors: boolean = false
  ) => (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border bg-card p-3">
      <span className="text-[13px] font-semibold text-foreground">{label}</span>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onChange(true)}
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-bold transition-all focus-ring",
            value === true
              ? invertColors
                ? "bg-rose-600 text-white shadow-sm"
                : "bg-emerald-600 text-white shadow-sm"
              : "bg-muted text-muted-foreground hover:bg-accent"
          )}
        >
          <Check className="size-3.5" /> Yes
        </button>
        <button
          type="button"
          onClick={() => onChange(false)}
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-bold transition-all focus-ring",
            value === false
              ? invertColors
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-rose-600 text-white shadow-sm"
              : "bg-muted text-muted-foreground hover:bg-accent"
          )}
        >
          <X className="size-3.5" /> No
        </button>
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px] max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[18px]">
            <BookOpen className="size-5 text-primary" /> Daily Personal Reflection Journal
          </DialogTitle>
          <DialogDescription>
            Honest self-reflection for personal growth, boundary awareness, and emotional accountability.
          </DialogDescription>
        </DialogHeader>

        {/* Tab navigation */}
        <div className="flex items-center gap-1 rounded-xl bg-muted p-1">
          <button
            type="button"
            onClick={() => setActiveTab("today")}
            className={cn(
              "flex-1 rounded-lg py-1.5 text-[12.5px] font-bold transition-all",
              activeTab === "today" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            Today's Reflection ({selectedDate})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12.5px] font-bold transition-all",
              activeTab === "history" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <History className="size-3.5" /> Journal History ({reflections.length})
          </button>
        </div>

        {activeTab === "today" ? (
          <form onSubmit={handleSave} className="space-y-4 py-2">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-primary/5 border border-primary/20 px-3.5 py-2">
              <span className="text-[12px] font-medium text-primary flex items-center gap-1.5">
                <Calendar className="size-3.5" /> Logging reflection for:
              </span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-lg border border-primary/20 bg-background px-2 py-1 text-[12px] font-bold text-foreground focus-ring"
              />
            </div>

            {/* Prompt 1 */}
            {renderYesNoQuestion("Did I respect other people's boundaries today?", boundaries, setBoundaries)}

            {/* Prompt 2 */}
            {renderYesNoQuestion("Did I control my anger and reactions?", emotional, setEmotional)}

            {/* Prompt 3 */}
            {renderYesNoQuestion("Did I behave in a way I am proud of?", proud, setProud)}

            {/* Prompt 4 */}
            {renderYesNoQuestion("Did I follow my routine?", routine, setRoutine)}

            {/* Prompt 5 */}
            {renderYesNoQuestion(
              "Did I break any personal commitment?",
              commitmentsBroke,
              setCommitmentsBroke,
              true // Yes means commitment was broken (negative)
            )}

            {/* Prompt 6 */}
            <div className="space-y-1.5">
              <label className="text-[12.5px] font-semibold text-foreground">
                What triggered any negative behavior or emotion today?
              </label>
              <textarea
                rows={2}
                placeholder="Reflect on the emotional state, situation, or trigger..."
                value={trigger}
                onChange={(e) => setTrigger(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs focus-ring"
              />
            </div>

            {/* Prompt 7 */}
            <div className="space-y-1.5">
              <label className="text-[12.5px] font-semibold text-foreground">
                What will I consciously improve tomorrow?
              </label>
              <textarea
                rows={2}
                placeholder="Actionable commitment for tomorrow..."
                value={improvementTomorrow}
                onChange={(e) => setImprovementTomorrow(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs focus-ring"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              {savedSuccess ? (
                <span className="text-[12px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Sparkles className="size-4" /> Reflection Saved!
                </span>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
                <Button type="submit" size="sm">
                  Save Journal Entry
                </Button>
              </div>
            </div>
          </form>
        ) : (
          <div className="space-y-3 py-2">
            {reflections.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground text-xs">
                No past reflection entries recorded yet.
              </div>
            ) : (
              reflections
                .sort((a, b) => (a.date > b.date ? -1 : 1))
                .map((ref) => (
                  <div key={ref.id} className="rounded-2xl border border-border bg-card p-4 space-y-2">
                    <div className="flex items-center justify-between border-b border-border/40 pb-2">
                      <span className="text-[13px] font-bold text-foreground flex items-center gap-1.5">
                        <Calendar className="size-3.5 text-primary" /> {ref.date}
                      </span>
                      <button
                        onClick={() => {
                          setSelectedDate(ref.date);
                          setActiveTab("today");
                        }}
                        className="text-[11px] font-semibold text-primary hover:underline"
                      >
                        Edit Entry
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                      <div>
                        Boundaries:{" "}
                        <span className="font-semibold">
                          {ref.answers.boundaries === true ? "✅ Yes" : ref.answers.boundaries === false ? "❌ No" : "—"}
                        </span>
                      </div>
                      <div>
                        Anger Control:{" "}
                        <span className="font-semibold">
                          {ref.answers.emotional === true ? "✅ Yes" : ref.answers.emotional === false ? "❌ No" : "—"}
                        </span>
                      </div>
                      <div>
                        Proud of Behavior:{" "}
                        <span className="font-semibold">
                          {ref.answers.proud === true ? "✅ Yes" : ref.answers.proud === false ? "❌ No" : "—"}
                        </span>
                      </div>
                      <div>
                        Routine Followed:{" "}
                        <span className="font-semibold">
                          {ref.answers.routine === true ? "✅ Yes" : ref.answers.routine === false ? "❌ No" : "—"}
                        </span>
                      </div>
                    </div>

                    {ref.answers.trigger ? (
                      <div className="rounded-xl bg-muted/40 p-2.5 text-[11.5px]">
                        <span className="font-bold block text-foreground mb-0.5">Trigger:</span>
                        <p className="text-muted-foreground">{ref.answers.trigger}</p>
                      </div>
                    ) : null}

                    {ref.answers.improvementTomorrow ? (
                      <div className="rounded-xl bg-emerald-500/10 p-2.5 text-[11.5px]">
                        <span className="font-bold block text-emerald-600 dark:text-emerald-400 mb-0.5">
                          Action Plan:
                        </span>
                        <p className="text-foreground">{ref.answers.improvementTomorrow}</p>
                      </div>
                    ) : null}
                  </div>
                ))
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
