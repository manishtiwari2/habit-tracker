import { describe, expect, it } from "vitest";
import type { CheckIn } from "./types";
import { p30Date } from "./p30";
import { makeUser } from "./utils";
import {
  buildLeaderboard,
  currentChallengeWeek,
  scoreAllUsers,
  scoreUser,
  scoreWeek,
  streakMultiplier,
  weekRange,
} from "./scoring";

const ALL_WINS = { body: true, fuel: true, mind: true, build: true, document: true };
const NO_WINS = { body: false, fuel: false, mind: false, build: false, document: false };
const ALL_RULES = { wake: true, sleep: true, phone: true, checkin: true, "never-twice": true };

function checkIn(day: number, over: Partial<CheckIn> = {}): CheckIn {
  return {
    userId: "u1",
    date: p30Date(day),
    day,
    level: "standard",
    badDay: false,
    wins: ALL_WINS,
    nonNegotiables: ALL_RULES,
    createdAt: p30Date(day),
    updatedAt: p30Date(day),
    ...over,
  };
}

/** Perfect check-ins for days 1..n in a row. */
const run = (n: number): CheckIn[] => Array.from({ length: n }, (_, i) => checkIn(i + 1));

describe("streakMultiplier", () => {
  it("steps up at 3, 7 and 14 clean days", () => {
    expect(streakMultiplier(0)).toBe(1);
    expect(streakMultiplier(2)).toBe(1);
    expect(streakMultiplier(3)).toBe(1.1);
    expect(streakMultiplier(6)).toBe(1.1);
    expect(streakMultiplier(7)).toBe(1.25);
    expect(streakMultiplier(13)).toBe(1.25);
    expect(streakMultiplier(14)).toBe(1.5);
    expect(streakMultiplier(30)).toBe(1.5);
  });
});

describe("scoreUser", () => {
  it("scores a perfect first day with no multiplier", () => {
    const b = scoreUser("u1", run(1)).days[0].breakdown;
    expect(b.wins).toBe(50);
    expect(b.nonNeg).toBe(25);
    expect(b.perfect).toBe(15);
    expect(b.streak).toBe(0);
  });

  it("applies x1.1 to the day's base points on day 3 of a streak", () => {
    const days = scoreUser("u1", run(3)).days;
    expect(days[1].breakdown.streak).toBe(0);
    expect(days[2].breakdown.streak).toBe(9); // 90 base x 0.1
  });

  it("applies x1.25 at 7 and x1.5 at 14", () => {
    const days = scoreUser("u1", run(14)).days;
    expect(days[6].breakdown.streak).toBe(23); // round(90 x 0.25)
    expect(days[13].breakdown.streak).toBe(45); // 90 x 0.5
  });

  it("resets the multiplier after a missed day", () => {
    const checkIns = [...run(5), ...[7, 8].map((d) => checkIn(d))]; // day 6 missed
    const s = scoreUser("u1", checkIns);
    expect(s.days[4].breakdown.streak).toBeGreaterThan(0);
    expect(s.days[6].streak).toBe(1);
    expect(s.days[6].breakdown.streak).toBe(0);
    expect(s.longestStreak).toBe(5);
  });

  it("does not multiply a day that is not clean", () => {
    const checkIns = [
      ...run(3),
      checkIn(4, { wins: { ...ALL_WINS, document: false } }),
    ];
    const d4 = scoreUser("u1", checkIns).days[3];
    expect(d4.clean).toBe(false);
    expect(d4.breakdown.streak).toBe(0);
    expect(d4.streak).toBe(0);
  });

  it("halves win points on a bad day and gives no perfect bonus", () => {
    const b = scoreUser("u1", [checkIn(1, { badDay: true })]).days[0].breakdown;
    expect(b.wins).toBe(25);
    expect(b.perfect).toBe(0);
  });

  it("gives 5 points per ground rule and 10 per win on a partial day", () => {
    const c = checkIn(1, {
      wins: { ...NO_WINS, body: true, mind: true },
      nonNegotiables: { wake: true, sleep: true },
    });
    const b = scoreUser("u1", [c]).days[0].breakdown;
    expect(b.wins).toBe(20);
    expect(b.nonNeg).toBe(10);
    expect(b.perfect).toBe(0);
  });

  it("adds the Day 7 milestone only when the day is clean", () => {
    const clean = scoreUser("u1", run(7)).days[6].breakdown.milestone;
    const messy = scoreUser("u1", [
      ...run(6),
      checkIn(7, { wins: { ...ALL_WINS, fuel: false } }),
    ]).days[6].breakdown.milestone;
    expect(clean).toBe(50);
    expect(messy).toBe(0);
  });

  it("ignores another user's check-ins and returns zero for nobody", () => {
    expect(scoreUser("u1", run(3).map((c) => ({ ...c, userId: "u2" }))).points).toBe(0);
    expect(scoreUser("u1", []).points).toBe(0);
  });

  it("totals the days plus badges", () => {
    const s = scoreUser("u1", run(3));
    const sum = s.days.reduce((n, d) => n + d.points, 0);
    expect(s.points).toBe(sum);
  });
});

describe("buildLeaderboard", () => {
  const mk = (id: string, joinedAt: string, level: "starter" | "standard" | "athlete" = "standard") =>
    makeUser({ id, name: id, email: `${id}@example.com`, level, joinedAt });

  it("ranks by points, highest first", () => {
    const users = [mk("a", "2026-11-01T00:00:00Z"), mk("b", "2026-11-01T00:00:00Z")];
    const checkIns = [...run(1).map((c) => ({ ...c, userId: "a" })), ...run(3).map((c) => ({ ...c, userId: "b" }))];
    const rows = buildLeaderboard(users, scoreAllUsers(users, checkIns));
    expect(rows.map((r) => r.userId)).toEqual(["b", "a"]);
  });

  it("breaks an exact tie by earliest join date", () => {
    const users = [mk("late", "2026-11-05T00:00:00Z"), mk("early", "2026-11-01T00:00:00Z")];
    const rows = buildLeaderboard(users, scoreAllUsers(users, []));
    expect(rows.map((r) => r.userId)).toEqual(["early", "late"]);
  });

  it("ranks only the users it is given (a level board)", () => {
    const users = [mk("s", "2026-11-01T00:00:00Z", "starter"), mk("a", "2026-11-01T00:00:00Z", "athlete")];
    const scores = scoreAllUsers(users, []);
    const starters = buildLeaderboard(users.filter((u) => u.level === "starter"), scores);
    expect(starters.map((r) => r.userId)).toEqual(["s"]);
  });

  it("ranks a week from that week's own points, and the season from the total", () => {
    const users = [mk("early", "2026-11-01T00:00:00Z"), mk("late", "2026-11-01T00:00:00Z")];
    // "early" is strong in week 1 only, "late" is strong in week 2 only.
    const checkIns = [
      ...run(7).map((c) => ({ ...c, userId: "early" })),
      ...[8, 9, 10, 11, 12, 13, 14].map((d) => ({ ...checkIn(d), userId: "late" })),
      ...[8, 9].map((d) => ({ ...checkIn(d), userId: "early" })),
    ];
    const scores = scoreAllUsers(users, checkIns);

    const week1 = buildLeaderboard(users, scores, scoreWeek(users, checkIns, 1));
    const week2 = buildLeaderboard(users, scores, scoreWeek(users, checkIns, 2));
    const season = buildLeaderboard(users, scores);

    expect(week1[0].userId).toBe("early");
    expect(week2[0].userId).toBe("late");
    expect(season.map((r) => r.scoreValue)).toEqual([scores[season[0].userId].points, scores[season[1].userId].points]);
  });
});

describe("challenge weeks", () => {
  it("covers Days 1-7, 8-14, 15-21 and 22-30", () => {
    expect(weekRange(1)).toEqual({ from: 1, to: 7 });
    expect(weekRange(2)).toEqual({ from: 8, to: 14 });
    expect(weekRange(3)).toEqual({ from: 15, to: 21 });
    expect(weekRange(4)).toEqual({ from: 22, to: 30 });
  });

  it("keeps out-of-range weeks inside the challenge", () => {
    expect(weekRange(0)).toEqual({ from: 1, to: 7 });
    expect(weekRange(9)).toEqual({ from: 22, to: 30 });
  });

  it("names the current week from the date", () => {
    expect(currentChallengeWeek(p30Date(1))).toBe(1);
    expect(currentChallengeWeek(p30Date(7))).toBe(1);
    expect(currentChallengeWeek(p30Date(8))).toBe(2);
    expect(currentChallengeWeek(p30Date(22))).toBe(4);
    expect(currentChallengeWeek(p30Date(30))).toBe(4);
  });

  it("uses week 1 before the challenge and the last week after it", () => {
    expect(currentChallengeWeek("2026-10-01")).toBe(1);
    expect(currentChallengeWeek("2026-12-15")).toBe(4);
  });
});

describe("weekly scoring is independent of the season", () => {
  it("restarts the streak and multiplier on the first day of the week", () => {
    const checkIns = run(14);
    const season = scoreUser("u1", checkIns).days[7]; // Day 8 of the season
    const week2 = scoreUser("u1", checkIns, weekRange(2)).days[0]; // Day 8 as the week's first day

    expect(season.day).toBe(8);
    expect(week2.day).toBe(8);
    expect(season.streak).toBe(8);
    expect(season.breakdown.streak).toBeGreaterThan(0); // x1.25 earned over eight days
    expect(week2.streak).toBe(1);
    expect(week2.breakdown.streak).toBe(0); // no multiplier yet inside week 2
  });

  it("gives week 1 the same points as the season's first seven days", () => {
    const checkIns = run(14);
    const season = scoreUser("u1", checkIns);
    const week1 = scoreUser("u1", checkIns, weekRange(1));
    expect(week1.points).toBe(season.challengeWeekPoints[1]);
  });

  it("ignores check-ins from other weeks", () => {
    const onlyWeek1 = run(7);
    expect(scoreUser("u1", onlyWeek1, weekRange(1)).points).toBeGreaterThan(0);
    expect(scoreUser("u1", onlyWeek1, weekRange(2)).points).toBe(0);
  });

  it("does not turn a week score into the season score", () => {
    const users = [makeUser({ id: "u1", name: "u1", email: "u1@example.com" })];
    const checkIns = run(14);
    const week2 = scoreWeek(users, checkIns, 2).u1;
    const season = scoreUser("u1", checkIns).points;
    expect(week2).toBeGreaterThan(0);
    expect(week2).toBeLessThan(season);
  });

  it("scores a week only on its own days", () => {
    const week = weekRange(3);
    const s = scoreUser("u1", run(30), week);
    expect(s.days.map((d) => d.day)).toEqual(Array.from({ length: 7 }, (_, i) => week.from + i));
  });
});
