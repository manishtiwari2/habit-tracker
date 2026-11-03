import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import type { CategoryId, Frequency, Habit } from "@/lib/types";
import { CATEGORIES } from "@/lib/categories";
import { useApp } from "@/lib/store";
import { DOW_LABEL, todayISO } from "@/lib/date";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn, uid } from "@/lib/utils";

const EMOJI = [
  "⏰", "💧", "🧘", "📖", "📵", "🥗", "🍽️", "💻", "🛡️", "🗣️",
  "🏃", "🪷", "📚", "🌙", "🎨", "✍️", "🎯", "🧠", "☀️", "🙏",
];

const BLANK = {
  name: "",
  emoji: "🎯",
  description: "",
  category: "other" as CategoryId,
  kind: "daily" as Frequency["kind"],
  daysOfWeek: [1, 2, 3, 4, 5],
  targetDays: 30,
  active: true,
  // Filled in when the dialog opens, so it is always today's date and never stale.
  startDate: "",
};

/** A real calendar date in YYYY-MM-DD form that is not in the future. */
function isValidStart(iso: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(Date.parse(iso)) && iso <= todayISO();
}

export function HabitDialog({
  open,
  onOpenChange,
  habit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Omit to create a new habit. */
  habit?: Habit;
}) {
  const currentUserId = useApp((s) => s.currentUserId);
  const saveHabit = useApp((s) => s.saveHabit);
  const removeHabit = useApp((s) => s.removeHabit);
  const habits = useApp((s) => s.data.habits);

  const [form, setForm] = useState(BLANK);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Reset the form each time the dialog opens so a cancelled edit leaves nothing behind.
  useEffect(() => {
    if (!open) return;
    setConfirmDelete(false);
    if (habit) {
      setForm({
        name: habit.name,
        emoji: habit.emoji,
        description: habit.description,
        category: habit.category,
        kind: habit.frequency.kind,
        daysOfWeek:
          habit.frequency.kind === "weekly" ? habit.frequency.daysOfWeek : BLANK.daysOfWeek,
        targetDays: habit.targetDays,
        active: habit.active,
        startDate: (habit.createdAt || "").slice(0, 10) || todayISO(),
      });
    } else {
      setForm({ ...BLANK, startDate: todayISO() });
    }
  }, [open, habit]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const frequency: Frequency =
    form.kind === "weekly"
      ? { kind: "weekly", daysOfWeek: form.daysOfWeek }
      : form.kind === "custom"
        ? { kind: "custom", timesPerMonth: form.targetDays }
        : { kind: "daily" };

  const startOk = isValidStart(form.startDate);
  const canSave =
    form.name.trim().length > 0 &&
    startOk &&
    (form.kind !== "weekly" || form.daysOfWeek.length > 0);

  const onSave = () => {
    if (!canSave) return;
    const next: Habit = {
      id: habit?.id ?? uid("h"),
      userId: habit?.userId ?? currentUserId,
      name: form.name.trim(),
      emoji: form.emoji,
      description: form.description.trim(),
      category: form.category,
      frequency,
      targetDays: Math.max(1, Math.min(31, form.targetDays)),
      active: form.active,
      sortOrder:
        habit?.sortOrder ?? habits.filter((h) => h.userId === currentUserId).length,
      // Keep the original timestamp unless the start date was changed.
      createdAt:
        habit && form.startDate === (habit.createdAt || "").slice(0, 10)
          ? habit.createdAt
          : `${form.startDate}T00:00:00.000Z`,
    };
    void saveHabit(next);
    onOpenChange(false);
  };

  const onDelete = () => {
    if (!habit) return;
    void removeHabit(habit.id);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{habit ? "Edit habit" : "New habit"}</DialogTitle>
          <DialogDescription>
            {habit
              ? "Changes apply to every month — past checks are kept."
              : "Keep it specific enough that you always know whether you did it."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Field label="Name">
            <Input
              value={form.name}
              autoFocus
              placeholder="e.g. Daily DSA Problem"
              onChange={(e) => set("name", e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onSave()}
            />
          </Field>

          <Field label="Icon">
            <div className="flex flex-wrap gap-1.5">
              {EMOJI.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => set("emoji", e)}
                  className={cn(
                    "grid size-9 place-items-center rounded-xl border text-[17px] transition-colors focus-ring",
                    form.emoji === e
                      ? "border-primary bg-primary/10"
                      : "border-border hover:bg-accent",
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Description" hint="Optional — what counts as done.">
            <Textarea
              value={form.description}
              placeholder="Ten pages minimum, any book."
              onChange={(e) => set("description", e.target.value)}
            />
          </Field>

          <Field
            label="Started on"
            hint="Already been doing this? Pick the day you began, then tick the earlier days on the tracker. Your streak counts from this date."
          >
            <Input
              type="date"
              max={todayISO()}
              value={form.startDate}
              onChange={(e) => set("startDate", e.target.value)}
            />
            {!startOk ? (
              <p className="mt-1 text-[12px] text-destructive">Pick a date that is today or earlier.</p>
            ) : null}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <Select
                value={form.category}
                onValueChange={(v) => set("category", v as CategoryId)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field label="Frequency">
              <Select
                value={form.kind}
                onValueChange={(v) => set("kind", v as Frequency["kind"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Every day</SelectItem>
                  <SelectItem value="weekly">Specific weekdays</SelectItem>
                  <SelectItem value="custom">Custom target</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          {form.kind === "weekly" ? (
            <Field label="Days" hint="Unselected days are skipped, not counted as misses.">
              <div className="flex gap-1.5">
                {DOW_LABEL.map((label, i) => {
                  const on = form.daysOfWeek.includes(i);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() =>
                        set(
                          "daysOfWeek",
                          on
                            ? form.daysOfWeek.filter((d) => d !== i)
                            : [...form.daysOfWeek, i].sort(),
                        )
                      }
                      className={cn(
                        "h-9 flex-1 rounded-xl border text-[12px] font-medium transition-colors focus-ring",
                        on ? "border-primary bg-primary/10 text-primary" : "border-border",
                      )}
                    >
                      {label.slice(0, 2)}
                    </button>
                  );
                })}
              </div>
              {form.daysOfWeek.length === 0 ? (
                <p className="mt-1 text-[12px] text-destructive">Please select at least one day.</p>
              ) : null}
            </Field>
          ) : null}

          <Field
            label="Monthly target"
            hint="How many days this month count as a full score."
          >
            <Input
              type="number"
              min={1}
              max={31}
              value={form.targetDays}
              onChange={(e) => set("targetDays", Number(e.target.value))}
            />
          </Field>

          <div className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
            <div>
              <p className="text-[13.5px] font-medium">Active</p>
              <p className="text-[12px] text-muted-foreground">
                Paused habits keep their history but leave the daily list.
              </p>
            </div>
            <Switch checked={form.active} onCheckedChange={(v) => set("active", v)} />
          </div>
        </div>

        <DialogFooter className="sm:justify-between">
          {habit ? (
            <Button
              variant={confirmDelete ? "destructive" : "ghost"}
              onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
              className={cn(!confirmDelete && "text-destructive hover:text-destructive")}
            >
              <Trash2 />
              {confirmDelete ? "Delete permanently" : "Delete"}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={onSave} disabled={!canSave}>
              {habit ? "Save changes" : "Add habit"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
