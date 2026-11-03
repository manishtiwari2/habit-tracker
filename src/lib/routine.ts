/**
 * Custom routines: a person follows one level overall, but can take any single
 * daily win from a different level. For example "Athlete" Body with "Starter"
 * Mind. Pillars they have not changed simply follow their level, so levelling up
 * carries every unchanged pillar along with it.
 */

import type { Level, Routine, User, WinPillar } from "./types";
import { LEVELS, PILLARS } from "./p30";

type RoutineOwner = Pick<User, "level" | "routine">;

/** The level whose version of this win the person follows. */
export function winLevel(owner: RoutineOwner, pillar: WinPillar): Level {
  return owner.routine?.[pillar] ?? owner.level;
}

/** What each of the 5 daily wins asks of this person today. */
export function winTexts(owner: RoutineOwner): Record<WinPillar, string> {
  const out = {} as Record<WinPillar, string>;
  for (const p of PILLARS) out[p.id] = LEVELS[winLevel(owner, p.id)].wins[p.id];
  return out;
}

/** True when at least one win differs from the person's level. */
export function hasCustomRoutine(owner: RoutineOwner): boolean {
  return PILLARS.some((p) => winLevel(owner, p.id) !== owner.level);
}

/**
 * The routine to store: only the pillars that differ from `base`, so a pillar
 * set back to the base level stops being "custom" and follows level-ups again.
 */
export function compactRoutine(chosen: Partial<Record<WinPillar, Level>>, base: Level): Routine {
  const out: Routine = {};
  for (const p of PILLARS) {
    const level = chosen[p.id];
    if (level && level !== base) out[p.id] = level;
  }
  return out;
}

/** "Custom mix" for someone with a changed win, otherwise their level's name. */
export function routineLabel(owner: RoutineOwner): string {
  return hasCustomRoutine(owner) ? `${LEVELS[owner.level].label} + custom mix` : LEVELS[owner.level].label;
}
