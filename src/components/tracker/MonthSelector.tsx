import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MonthKey } from "@/lib/types";
import { MONTH_NAMES, monthLabel, sameMonth, shiftMonth } from "@/lib/date";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DEFAULT_MONTH } from "@/lib/seed";

const YEARS = [2025, 2026, 2027, 2028];

export function MonthSelector({
  month,
  onChange,
}: {
  month: MonthKey;
  onChange: (k: MonthKey) => void;
}) {
  const isCurrent = sameMonth(month, DEFAULT_MONTH);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center rounded-full border border-border bg-card">
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-l-full"
          aria-label="Previous month"
          onClick={() => onChange(shiftMonth(month, -1))}
        >
          <ChevronLeft />
        </Button>
        <span className="min-w-[132px] px-1 text-center text-[13.5px] font-semibold tracking-tight">
          {monthLabel(month)}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-r-full"
          aria-label="Next month"
          onClick={() => onChange(shiftMonth(month, 1))}
        >
          <ChevronRight />
        </Button>
      </div>

      <Select
        value={String(month.month)}
        onValueChange={(v) => onChange({ ...month, month: Number(v) })}
      >
        <SelectTrigger className="hidden h-8 w-[128px] rounded-full text-[13px] sm:flex">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {MONTH_NAMES.map((m, i) => (
            <SelectItem key={m} value={String(i)}>
              {m}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={String(month.year)} onValueChange={(v) => onChange({ ...month, year: Number(v) })}>
        <SelectTrigger className="hidden h-8 w-[92px] rounded-full text-[13px] sm:flex">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {YEARS.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {!isCurrent ? (
        <Button variant="ghost" size="sm" onClick={() => onChange(DEFAULT_MONTH)}>
          Today
        </Button>
      ) : null}
    </div>
  );
}
