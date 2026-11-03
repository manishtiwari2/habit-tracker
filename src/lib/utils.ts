import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Level, Role, Routine, User, UserId } from "./types";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

export function uid(prefix = "id"): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return `${Math.round(days / 7)}w ago`;
}

/** Number of shared accent hues in the palette (see `--accent-N` in index.css). */
export const ACCENT_COUNT = 12;

/** Deterministic 32-bit string hash (FNV-1a), used to bucket ids stably. */
export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The `--accent-N` CSS var name for a user, stable across sessions. */
export function accentVarFor(id: UserId): string {
  return `--accent-${hashString(id) % ACCENT_COUNT}`;
}

/** Up to two initials from a display name. */
export function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** First name (or the whole string if single-word) for tight UI. */
export function shortNameFrom(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/** Derive a display name from an email when none was supplied. */
export function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? email;
  const words = local.split(/[._\-+]+/).filter(Boolean);
  if (words.length === 0) return email;
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/** Build a full participant profile from its parts. */
export function makeUser(partial: {
  id: UserId;
  name: string;
  email: string;
  level?: Level;
  role?: Role;
  buddyId?: UserId | null;
  joinedAt?: string;
  avatarUrl?: string;
  bio?: string;
  goal?: string;
  routine?: Routine;
}): User {
  return {
    id: partial.id,
    name: partial.name,
    shortName: shortNameFrom(partial.name),
    initials: initialsFor(partial.name),
    accentVar: accentVarFor(partial.id),
    email: partial.email,
    level: partial.level ?? "starter",
    role: partial.role ?? "member",
    buddyId: partial.buddyId ?? null,
    joinedAt: partial.joinedAt ?? new Date().toISOString(),
    avatarUrl: partial.avatarUrl,
    bio: partial.bio,
    goal: partial.goal,
    routine: partial.routine,
  };
}
