import { describe, expect, it } from "vitest";
import { dateKey, emptyProgress, RoundRecord, weeklySummary } from "./progress";

const round = (endedAt: string, outcome: RoundRecord["outcome"] = "completed"): RoundRecord => ({
  id: endedAt, game: "sudoku", level: 1, startedAt: endedAt, endedAt,
  outcome, durationSeconds: 0, mistakes: 0, hints: 0,
});

describe("Home weekly summary", () => {
  it("lists Monday through Sunday across a year boundary and counts each played day once", () => {
    const p = emptyProgress();
    p.days = ["2026-12-27", "2026-12-28", "2026-12-28", "2027-01-03", "2027-01-04"];
    const week = weeklySummary(p, "2027-01-03");
    expect(week.days.map((day) => day.key)).toEqual([
      "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
    ]);
    expect(week.daysPlayed).toBe(2);
    expect(week.days.map((day) => day.played)).toEqual([true, false, false, false, false, false, true]);
  });

  it("counts only completed games whose local finish date belongs to this week", () => {
    const p = emptyProgress();
    p.rounds = [
      round(new Date(2026, 11, 27, 23, 59).toISOString()),
      round(new Date(2026, 11, 28, 0, 0).toISOString()),
      round(new Date(2027, 0, 3, 23, 59).toISOString()),
      round(new Date(2027, 0, 4, 0, 0).toISOString()),
      round(new Date(2026, 11, 30, 12).toISOString(), "quit"),
    ];
    expect(weeklySummary(p, dateKey(new Date(2027, 0, 1))).gamesFinished).toBe(2);
  });

  it("returns zero counts and seven unticked days for empty progress", () => {
    const week = weeklySummary(emptyProgress(), "2026-12-27");
    expect(week.daysPlayed).toBe(0);
    expect(week.gamesFinished).toBe(0);
    expect(week.days).toHaveLength(7);
    expect(week.days.every((day) => !day.played)).toBe(true);
  });
});