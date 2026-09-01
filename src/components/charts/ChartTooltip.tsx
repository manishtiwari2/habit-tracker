import type { TooltipProps } from "recharts";

/**
 * One tooltip for every chart in the app. Values are ink-coloured with a small
 * colour chip carrying identity, so the number never depends on hue to be read.
 */
export function ChartTooltip({
  active,
  payload,
  label,
  formatter,
}: TooltipProps<number, string> & { formatter?: (v: number) => string }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-border bg-popover px-3 py-2 shadow-xl">
      {label !== undefined ? (
        <p className="mb-1 text-[11px] font-semibold text-muted-foreground">{String(label)}</p>
      ) : null}
      <div className="space-y-0.5">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center gap-2 text-[12.5px]">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ background: p.color ?? p.stroke }}
              aria-hidden="true"
            />
            {payload.length > 1 ? (
              <span className="text-muted-foreground">{p.name}</span>
            ) : null}
            <span className="ml-auto font-semibold tnum">
              {formatter ? formatter(Number(p.value)) : p.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
