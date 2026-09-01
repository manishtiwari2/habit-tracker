import type { MonthKey } from "@/lib/types";
import { DOW_SHORT, dayNumber, dayOfWeek, isFuture, isToday, monthDays } from "@/lib/date";
import { cn } from "@/lib/utils";

/**
 * Calendar heatmap for one month. Sequential encoding: one hue, light → dark,
 * where the lightest step means "near zero" and is allowed to recede into the
 * surface. Never a rainbow, and never a second hue.
 */
export function Heatmap({
  month,
  valueOf,
  hue = "var(--primary)",
}: {
  month: MonthKey;
  /** 0–1 for a given ISO day. */
  valueOf: (iso: string) => number;
  hue?: string;
}) {
  const days = monthDays(month);
  // Pad so the first day lands under its weekday column.
  const lead = dayOfWeek(days[0]);

  const step = (v: number): string => {
    if (v <= 0) return "hsl(var(--muted) / 0.55)";
    if (v < 0.25) return `hsl(${hue} / 0.22)`;
    if (v < 0.5) return `hsl(${hue} / 0.42)`;
    if (v < 0.75) return `hsl(${hue} / 0.65)`;
    if (v < 1) return `hsl(${hue} / 0.85)`;
    return `hsl(${hue})`;
  };

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5">
        {DOW_SHORT.map((d, i) => (
          <div
            key={i}
            className="pb-0.5 text-center text-[10px] font-medium text-muted-foreground"
          >
            {d}
          </div>
        ))}

        {Array.from({ length: lead }, (_, i) => (
          <div key={`pad-${i}`} aria-hidden="true" />
        ))}

        {days.map((d) => {
          const v = valueOf(d);
          const future = isFuture(d);
          return (
            <div
              key={d}
              title={`${d} — ${Math.round(v * 100)}%`}
              className={cn(
                "grid aspect-square place-items-center rounded-lg text-[10.5px] font-semibold tnum transition-transform hover:scale-105",
                isToday(d) && "ring-2 ring-primary ring-offset-1 ring-offset-card",
                future && "opacity-30",
              )}
              style={{
                background: future ? "hsl(var(--muted) / 0.3)" : step(v),
                color: v >= 0.75 && !future ? "white" : "hsl(var(--muted-foreground))",
              }}
            >
              {dayNumber(d)}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-end gap-1.5 text-[10.5px] text-muted-foreground">
        <span>Less</span>
        {[0, 0.2, 0.45, 0.7, 0.9, 1].map((v) => (
          <span
            key={v}
            className="size-3 rounded"
            style={{ background: step(v) }}
            aria-hidden="true"
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
