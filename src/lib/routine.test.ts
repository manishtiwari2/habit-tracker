import { describe, expect, it } from "vitest";
import { LEVELS } from "./p30";
import { compactRoutine, hasCustomRoutine, routineLabel, winLevel, winTexts } from "./routine";

describe("custom routines", () => {
  it("follows the level when nothing is customised", () => {
    const owner = { level: "standard" as const };
    expect(winLevel(owner, "body")).toBe("standard");
    expect(hasCustomRoutine(owner)).toBe(false);
    expect(winTexts(owner).mind).toBe(LEVELS.standard.wins.mind);
  });

  it("takes a single win from another level and leaves the rest alone", () => {
    const owner = { level: "standard" as const, routine: { body: "athlete" as const, mind: "starter" as const } };
    expect(winLevel(owner, "body")).toBe("athlete");
    expect(winLevel(owner, "mind")).toBe("starter");
    expect(winLevel(owner, "fuel")).toBe("standard");
    expect(winTexts(owner).body).toBe(LEVELS.athlete.wins.body);
    expect(winTexts(owner).mind).toBe(LEVELS.starter.wins.mind);
    expect(winTexts(owner).fuel).toBe(LEVELS.standard.wins.fuel);
    expect(hasCustomRoutine(owner)).toBe(true);
  });

  it("stores only the wins that differ from the base level", () => {
    const stored = compactRoutine({ body: "athlete", fuel: "standard", mind: "starter" }, "standard");
    expect(stored).toEqual({ body: "athlete", mind: "starter" });
  });

  it("is not custom once every pillar is back on the base level", () => {
    const stored = compactRoutine({ body: "standard", mind: "standard" }, "standard");
    expect(stored).toEqual({});
    expect(hasCustomRoutine({ level: "standard", routine: stored })).toBe(false);
  });

  it("carries unchanged wins up when the level goes up", () => {
    const routine = compactRoutine({ mind: "starter" }, "starter");
    // Mind equals the old base, so it was not stored and follows the new level.
    expect(routine).toEqual({});
    expect(winLevel({ level: "athlete", routine }, "mind")).toBe("athlete");
  });

  it("labels a mix so others can see it", () => {
    expect(routineLabel({ level: "athlete" })).toBe("Athlete");
    expect(routineLabel({ level: "athlete", routine: { mind: "starter" } })).toBe("Athlete + custom mix");
  });
});
