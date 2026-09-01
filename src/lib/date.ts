import type { MonthKey } from "./types";

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const DOW_SHORT = ["S", "M", "T", "W", "T", "F", "S"];
export const DOW_LABEL = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Local-time ISO day. Never use toISOString() — it shifts across UTC. */
export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function daysInMonth({ year, month }: MonthKey): number {
  return new Date(year, month + 1, 0).getDate();
}

/** All ISO day strings in a month, in order. */
export function monthDays(key: MonthKey): string[] {
  const n = daysInMonth(key);
  return Array.from({ length: n }, (_, i) => toISODate(new Date(key.year, key.month, i + 1)));
}

export function monthLabel(key: MonthKey): string {
  return `${MONTH_NAMES[key.month]} ${key.year}`;
}

export function monthShort(key: MonthKey): string {
  return `${MONTH_NAMES[key.month].slice(0, 3)} ${String(key.year).slice(2)}`;
}

export function monthKeyOf(iso: string): MonthKey {
  const d = fromISODate(iso);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function sameMonth(a: MonthKey, b: MonthKey): boolean {
  return a.year === b.year && a.month === b.month;
}

export function shiftMonth(key: MonthKey, delta: number): MonthKey {
  const d = new Date(key.year, key.month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function isWeekend(iso: string): boolean {
  const dow = fromISODate(iso).getDay();
  return dow === 0 || dow === 6;
}

export function dayOfWeek(iso: string): number {
  return fromISODate(iso).getDay();
}

export function dayNumber(iso: string): number {
  return fromISODate(iso).getDate();
}

export function isFuture(iso: string): boolean {
  return iso > todayISO();
}

export function isToday(iso: string): boolean {
  return iso === todayISO();
}

/**
 * The sheet groups a month into week bands 1..5 by calendar date
 * (1–7, 8–14, 15–21, 22–28, 29–end) rather than by ISO week, so month
 * totals always reconcile. We keep that behaviour.
 */
export function weekBandOf(iso: string): number {
  return Math.min(5, Math.floor((dayNumber(iso) - 1) / 7) + 1);
}

export function weekBands(key: MonthKey): { band: number; days: string[] }[] {
  const out: { band: number; days: string[] }[] = [];
  for (const d of monthDays(key)) {
    const b = weekBandOf(d);
    let bucket = out.find((x) => x.band === b);
    if (!bucket) {
      bucket = { band: b, days: [] };
      out.push(bucket);
    }
    bucket.days.push(d);
  }
  return out;
}

/** The last `n` days ending today, oldest first. */
export function lastNDays(n: number, endISO = todayISO()): string[] {
  const end = fromISODate(endISO);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(end);
    d.setDate(end.getDate() - (n - 1 - i));
    return toISODate(d);
  });
}

export function relativeDay(iso: string): string {
  const today = todayISO();
  if (iso === today) return "Today";
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (iso === toISODate(y)) return "Yesterday";
  const d = fromISODate(iso);
  return `${DOW_LABEL[d.getDay()]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)}`;
}

export function longDate(iso: string): string {
  const d = fromISODate(iso);
  return `${DOW_LABEL[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}
