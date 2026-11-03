import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { useApp } from "@/lib/store";
import { HABIT_TEMPLATES, habitKey, habitsFromActivities, type TemplateActivity } from "@/lib/habitTemplates";
import { todayISO } from "@/lib/date";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { cn, uid } from "@/lib/utils";

/**
 * Build one personal routine out of several: tick activities from any ready-made
 * routine and add them to your habits in one go.
 */
export function RoutineMixDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const currentUserId = useApp((s) => s.currentUserId);
  const habits = useApp((s) => s.data.habits);
  const saveHabit = useApp((s) => s.saveHabit);

  const mine = useMemo(() => habits.filter((h) => h.userId === currentUserId), [habits, currentUserId]);
  const have = useMemo(() => new Set(mine.map((h) => habitKey(h.name))), [mine]);

  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [startDate, setStartDate] = useState("");
  const [busy, setBusy] = useState(false);

  // A fresh, empty choice each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setPicked(new Set());
    setStartDate(todayISO());
    setBusy(false);
  }, [open]);

  const toggle = (id: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = (activities: TemplateActivity[]) => {
    const free = activities.filter((a) => !have.has(habitKey(a.name)));
    setPicked((p) => {
      const next = new Set(p);
      const allOn = free.every((a) => next.has(a.id));
      for (const a of free) (allOn ? next.delete(a.id) : next.add(a.id));
      return next;
    });
  };

  const startOk = /^\d{4}-\d{2}-\d{2}$/.test(startDate) && startDate <= todayISO();
  const chosen = HABIT_TEMPLATES.flatMap((t) => t.activities).filter((a) => picked.has(a.id));

  const add = async () => {
    if (!startOk || chosen.length === 0 || busy) return;
    setBusy(true);
    const created = habitsFromActivities(chosen, mine, {
      userId: currentUserId,
      startDate,
      firstSortOrder: mine.length,
      newId: () => uid("h"),
    });
    for (const habit of created) await saveHabit(habit);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Mix a routine</DialogTitle>
          <DialogDescription>
            Tick activities from any routine below. They are added to your habits as one personal routine, and you can edit
            each one afterwards.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <Field label="Count from" hint="Already doing these? Pick the day you started, then tick the earlier days on the tracker.">
            <Input type="date" max={todayISO()} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            {!startOk ? <p className="mt-1 text-[12px] text-destructive">Pick a date that is today or earlier.</p> : null}
          </Field>

          {HABIT_TEMPLATES.map((t) => {
            const free = t.activities.filter((a) => !have.has(habitKey(a.name)));
            const allOn = free.length > 0 && free.every((a) => picked.has(a.id));
            return (
              <section key={t.id} aria-label={t.name}>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[13.5px] font-extrabold uppercase tracking-[0.04em]">
                      <span aria-hidden="true">{t.emoji}</span> {t.name}
                    </h3>
                    <p className="text-[12px] text-muted-foreground">{t.blurb}</p>
                  </div>
                  {free.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => toggleAll(t.activities)}
                      className="shrink-0 text-[12px] font-bold text-primary focus-ring"
                    >
                      {allOn ? "Clear" : "Select all"}
                    </button>
                  ) : null}
                </div>

                <div className="space-y-1">
                  {t.activities.map((a) => {
                    const added = have.has(habitKey(a.name));
                    const on = picked.has(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        role="checkbox"
                        aria-checked={on || added}
                        disabled={added}
                        onClick={() => toggle(a.id)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-ring",
                          on ? "border-primary bg-primary/10" : "border-border",
                          added && "opacity-50",
                        )}
                      >
                        <span className="text-[18px]" aria-hidden="true">
                          {a.emoji}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13.5px] font-semibold">{a.name}</span>
                          <span className="block text-[12px] text-muted-foreground">{added ? "Already in your habits" : a.description}</span>
                        </span>
                        <span
                          className={cn(
                            "grid size-6 shrink-0 place-items-center rounded-md border-2",
                            on || added ? "border-primary bg-primary text-primary-foreground" : "border-border",
                          )}
                        >
                          {on || added ? <Check className="size-3.5" strokeWidth={3} /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => void add()} disabled={!startOk || chosen.length === 0 || busy}>
            {busy ? "Adding…" : chosen.length ? `Add ${chosen.length} ${chosen.length === 1 ? "habit" : "habits"}` : "Pick some activities"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
