import { cn } from "@/lib/utils";

interface MeterProps {
  /** 0–1 */
  value: number;
  hue?: string;
  className?: string;
  height?: number;
  /** Faint tick at the goal line, when the goal isn't 100%. */
  goal?: number;
}

export function Meter({ value, hue, className, height = 6, goal }: MeterProps) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div
      className={cn("relative w-full overflow-hidden rounded-full bg-muted", className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(v * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full"
        style={{
          width: `${v * 100}%`,
          background: hue ? `hsl(${hue})` : "hsl(var(--primary))",
          transition: "width .5s cubic-bezier(.22,1,.36,1)",
        }}
      />
      {goal !== undefined && goal > 0 && goal < 1 ? (
        <div
          className="absolute inset-y-0 w-px bg-foreground/25"
          style={{ left: `${goal * 100}%` }}
          aria-hidden="true"
        />
      ) : null}
    </div>
  );
}
