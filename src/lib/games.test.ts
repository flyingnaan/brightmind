import { describe, expect, it } from "vitest";
import { countSolutions, generateSudoku, nextStep, SUDOKU_LEVELS } from "./sudoku";
import { makeQuestion } from "./maths";
import { buildDeck, memoryLevel } from "./memory";
import { currentStreak, emptyProgress, GameId, longestStreak, mergeCloud, Progress, recordRound, RoundRecord, setLevel } from "./progress";

describe("sudoku", () => {
  it.each([1, 2, 3, 4, 5])("level %i has one answer and a valid grid", (level) => {
    const p = generateSudoku(level);
    const shape = SUDOKU_LEVELS[level - 1];
    expect(p.size).toBe(shape.size);
    expect(countSolutions([...p.puzzle], p)).toBe(1);
    expect(p.puzzle.filter((v) => v === 0).length).toBeGreaterThan(0);
    for (let r = 0; r < p.size; r++) {
      expect(new Set(p.solution.slice(r * p.size, (r + 1) * p.size)).size).toBe(p.size);
    }
    p.puzzle.forEach((v, i) => v && expect(v).toBe(p.solution[i]));
  });

  it("always offers a next step until the board is finished", () => {
    const p = generateSudoku(1);
    const cells = [...p.puzzle];
    let guard = 0;
    while (nextStep(cells, p) !== -1 && guard++ < 50) {
      const i = nextStep(cells, p);
      expect(cells[i]).toBe(0);
      cells[i] = p.solution[i];
    }
    expect(cells).toEqual(p.solution);
  });
});

describe("quick maths", () => {
  it.each([1, 2, 3, 4, 5])("level %i gives whole, non-negative answers", (level) => {
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion(level);
      const real = q.op === "+" ? q.a + q.b : q.op === "−" ? q.a - q.b : q.op === "×" ? q.a * q.b : q.a / q.b;
      expect(q.answer).toBe(q.c === undefined ? real : q.op2 === "+" ? real + q.c : real - q.c);
      expect(Number.isInteger(q.answer)).toBe(true);
      expect(q.answer).toBeGreaterThanOrEqual(0);
    }
  });

  it("level 1 answers stay within 40", () => {
    for (let i = 0; i < 200; i++) expect(makeQuestion(1).answer).toBeLessThanOrEqual(40);
  });
});

describe("memory match", () => {
  it("deals every picture exactly twice", () => {
    const deck = buildDeck(1, 18);
    expect(deck.length).toBe(memoryLevel(1).pairs * 2);
    const counts = new Map<number, number>();
    deck.forEach((d) => counts.set(d, (counts.get(d) || 0) + 1));
    expect([...counts.values()].every((n) => n === 2)).toBe(true);
  });
});

const round = (game: GameId, level: number, over: Partial<RoundRecord> = {}): RoundRecord => ({
  id: `r${n++}`,
  game,
  level,
  startedAt: "2026-12-23T10:00:00.000Z",
  endedAt: "2026-12-23T10:05:00.000Z",
  outcome: "completed",
  durationSeconds: 300,
  mistakes: 0,
  hints: 0,
  ...over,
});
let n = 0;
const play = (p: Progress, r: RoundRecord) => recordRound(p, r).progress;

describe("progress", () => {
  it("counts the day once and moves up after two clean rounds in a row", () => {
    let p = play(emptyProgress(), round("sudoku", 1));
    expect(p.levels.sudoku).toBe(1);
    p = play(p, round("sudoku", 1));
    expect(p.levels.sudoku).toBe(2);
    expect(p.notice.sudoku).toBe("up");
    expect(p.days.length).toBe(1);
    expect(p.finished.sudoku).toBe(2);
    expect(p.best.sudoku).toBe(1);
  });

  it("moves down after two hard rounds in a row, and a quit round counts as hard", () => {
    let p = setLevel(emptyProgress(), "maths", 3);
    p = play(p, round("maths", 3, { hints: 3 }));
    expect(p.levels.maths).toBe(3);
    p = play(p, round("maths", 3, { outcome: "quit" }));
    expect(p.levels.maths).toBe(2);
    expect(p.notice.maths).toBe("down");
    expect(p.finished.maths).toBe(1);
  });

  it("starts the count again when a different kind of round comes between", () => {
    let p = play(emptyProgress(), round("spot", 1));
    p = play(p, round("spot", 1, { hints: 1 }));
    p = play(p, round("spot", 1));
    expect(p.levels.spot).toBe(1);
    expect(p.streaks.spot.clean).toBe(1);
  });

  it("leaves the level alone when the player chose it themselves", () => {
    let p = play(emptyProgress(), round("memory", 1));
    p = setLevel(p, "memory", 1);
    p = recordRound(p, round("memory", 1), false).progress;
    p = play(p, round("memory", 1));
    expect(p.levels.memory).toBe(1);
  });

  it("never goes past level 5 or below level 1", () => {
    let p = setLevel(emptyProgress(), "maths", 9);
    expect(p.levels.maths).toBe(5);
    p = play(play(p, round("maths", 5)), round("maths", 5));
    expect(p.levels.maths).toBe(5);
    p = setLevel(p, "maths", 0);
    p = play(play(p, round("maths", 1, { outcome: "quit" })), round("maths", 1, { outcome: "quit" }));
    expect(p.levels.maths).toBe(1);
  });

  it("joins a guest's rounds with the account's without counting any twice", () => {
    const local = play(emptyProgress(), round("sudoku", 1, { id: "same" }));
    const merged = mergeCloud(local, "user-1", [round("sudoku", 1, { id: "same" }), round("sudoku", 1, { id: "other" })], []);
    expect(merged.rounds.length).toBe(2);
    expect(merged.finished.sudoku).toBe(2);
    expect(merged.owner).toBe("user-1");
    expect(mergeCloud(merged, "user-2", [], []).rounds.length).toBe(0);
  });

  it("counts days in a row, forgiving a day not yet played", () => {
    const days = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-10"];
    expect(currentStreak(days, "2026-12-23")).toBe(3);
    expect(currentStreak([...days, "2026-12-23"], "2026-12-23")).toBe(4);
    expect(currentStreak(days, "2026-12-25")).toBe(0);
    expect(longestStreak(days)).toBe(3);
  });
});
