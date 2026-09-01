import { Check, Flame } from "lucide-react";
import type { Habit } from "@/lib/types";
import { categoryHue, categoryLabel } from "@/lib/categories";
import { cn } from "@/lib/utils";

interface Props {
  habit: Habit;
  done: boolean;
  streak: number;
  onToggle: () => void;
  disabled?: boolean;
}

/**
 * The app's primary action. The whole row is the hit target — on a phone
 * you should be able to clear the day one-thumbed without aiming at a checkbox.
 */
export function HabitCheckRow({ habit, done, streak, onToggle, disabled }: Props) {
  const hue = categoryHue(habit.category);

  return (
    <button
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={done}
      className={cn(
        "group flex w-full items-center gap-3.5 rounded-2xl border px-3.5 py-3 text-left transition-all duration-150 focus-ring",
        "disabled:cursor-not-allowed disabled:opacity-45",
        done
          ? "border-transparent bg-[hsl(var(--success)/0.09)]"
          : "border-border bg-card hover:border-foreground/15 hover:bg-accent/40",
      )}
    >
      {/* Tick */}
      <span
        className={cn(
          "grid size-[26px] shrink-0 place-items-center rounded-full border-2 transition-all duration-150",
          done
            ? "border-transparent bg-[hsl(var(--success))] text-white"
            : "border-border group-hover:border-foreground/35",
        )}
      >
        {done ? <Check className="size-[15px] animate-pop-in" strokeWidth={3.2} /> : null}
      </span>

      {/* Emoji chip carries the category colour, so the row itself stays neutral */}
      <span
        className="grid size-9 shrink-0 place-items-center rounded-xl text-[17px]"
        style={{ background: `hsl(${hue} / 0.13)` }}
        aria-hidden="true"
      >
        {habit.emoji}
      </span>

      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-[14.5px] font-medium leading-tight transition-colors",
            done && "text-muted-foreground line-through decoration-muted-foreground/40",
          )}
        >
          {habit.name}
        </span>
        <span className="mt-0.5 block truncate text-[11.5px] text-muted-foreground">
          {categoryLabel(habit.category)}
        </span>
      </span>

      {streak > 0 ? (
        <span
          className={cn(
            "flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold tnum",
            streak >= 7
              ? "bg-orange-500/13 text-orange-600 dark:text-orange-400"
              : "bg-secondary text-muted-foreground",
          )}
        >
          <Flame className="size-3" />
          {streak}
        </span>
      ) : null}
    </button>
  );
}
