import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  /** HSL triplet for the icon only — the number stays foreground-coloured. */
  hue?: string;
  className?: string;
}

/**
 * The one stat format used across the app. The value is the loudest thing in
 * the tile; the icon is a quiet wayfinding cue, never a coloured blob.
 */
export function StatTile({ icon: Icon, label, value, sub, hue, className }: Props) {
  return (
    <div className={cn("card-elevated p-4 sm:p-5", className)}>
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-[15px]" style={hue ? { color: `hsl(${hue})` } : undefined} />
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em]">{label}</span>
      </div>
      <div className="mt-2.5 text-[26px] font-bold leading-none tracking-tight tnum sm:text-[30px]">
        {value}
      </div>
      {sub ? <div className="mt-1.5 text-[12.5px] text-muted-foreground">{sub}</div> : null}
    </div>
  );
}
