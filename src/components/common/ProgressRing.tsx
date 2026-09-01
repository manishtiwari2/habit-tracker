import { cn } from "@/lib/utils";

interface Props {
  /** 0–1 */
  value: number;
  size?: number;
  thickness?: number;
  /** HSL triplet, e.g. "252 84% 68%". Defaults to the primary token. */
  hue?: string;
  className?: string;
  children?: React.ReactNode;
  label?: string;
}

/**
 * A single-arc ring. Deliberately one colour and one arc — a stacked
 * multi-ring reads as decoration and is much harder to compare month to month.
 */
export function ProgressRing({
  value,
  size = 148,
  thickness = 11,
  hue,
  className,
  children,
  label,
}: Props) {
  const r = (size - thickness) / 2;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, value));
  const stroke = hue ? `hsl(${hue})` : "hsl(var(--primary))";

  return (
    <div className={cn("relative inline-grid place-items-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth={thickness}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          style={{ transition: "stroke-dashoffset .6s cubic-bezier(.22,1,.36,1)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        {children ?? (
          <div>
            <div className="text-[28px] font-bold leading-none tnum">{Math.round(clamped * 100)}%</div>
            {label ? (
              <div className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.11em] text-muted-foreground">
                {label}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
