import { describe, expect, it } from "vitest";
import { countSolutions, generateSudoku, nextStep, SUDOKU_LEVELS } from "./sudoku";
import { makeQuestion } from "./maths";
import { buildDeck, memoryLevel } from "./memory";
import { currentStreak, emptyProgress, longestStreak, recordWin, setLevel } from "./progress";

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
      expect(q.answer).toBe(real);
      expect(Number.isInteger(q.answer)).toBe(true);
      expect(q.answer).toBeGreaterThanOrEqual(0);
    }
  });

  it("level 1 stays within 10", () => {
    for (let i = 0; i < 200; i++) expect(makeQuestion(1).answer).toBeLessThanOrEqual(10);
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

describe("progress", () => {
  it("counts the day once and moves up a level only without help", () => {
    let p = recordWin(emptyProgress(), "sudoku", 1, "2026-12-23", false);
    expect(p.days).toEqual(["2026-12-23"]);
    expect(p.levels.sudoku).toBe(2);
    p = recordWin(p, "sudoku", 2, "2026-12-23", true);
    expect(p.days).toEqual(["2026-12-23"]);
    expect(p.levels.sudoku).toBe(2);
    expect(p.finished.sudoku).toBe(2);
    expect(p.best.sudoku).toBe(2);
  });

  it("never goes past level 5 or below level 1", () => {
    expect(recordWin(emptyProgress(), "maths", 5, "2026-12-23", false).levels.maths).toBe(5);
    expect(setLevel(emptyProgress(), "maths", 0).levels.maths).toBe(1);
  });

  it("counts days in a row, forgiving a day not yet played", () => {
    const days = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-10"];
    expect(currentStreak(days, "2026-12-23")).toBe(3);
    expect(currentStreak([...days, "2026-12-23"], "2026-12-23")).toBe(4);
    expect(currentStreak(days, "2026-12-25")).toBe(0);
    expect(longestStreak(days)).toBe(3);
  });
});
