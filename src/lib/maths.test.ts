import { describe, expect, it } from "vitest";
import { makeQuestion, makeRound } from "./maths";

// Repeatable sampling covers both operations and their range endpoints.
const seeded = () => {
  let seed = 731;
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
};

describe("Quick Maths difficulty", () => {
  it.each([[1, 20], [2, 50]])("level %i uses addition and subtraction with answers up to %i", (level, max) => {
    const rng = seeded();
    const questions = Array.from({ length: 1000 }, () => makeQuestion(level, rng));
    expect(new Set(questions.map((q) => q.op))).toEqual(new Set(["+", "−"]));
    questions.forEach((q) => {
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThanOrEqual(max);
    });
    expect(Math.max(...questions.map((q) => q.answer))).toBe(max);
  });

  it("level 3 uses two-digit addition and subtraction with answers up to 100", () => {
    const rng = seeded();
    const questions = Array.from({ length: 1000 }, () => makeQuestion(3, rng));
    expect(new Set(questions.map((q) => q.op))).toEqual(new Set(["+", "−"]));
    questions.forEach((q) => {
      expect(q.a).toBeGreaterThanOrEqual(10);
      expect(q.a).toBeLessThanOrEqual(99);
      expect(q.b).toBeGreaterThanOrEqual(10);
      expect(q.b).toBeLessThanOrEqual(99);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThanOrEqual(100);
    });
  });

  it.each([4, 5, 6])("level %i mixes addition, subtraction and times tables up to 10 x 10", (level) => {
    const rng = seeded();
    const questions = Array.from({ length: 1000 }, () => makeQuestion(level, rng));
    expect(new Set(questions.map((q) => q.op))).toEqual(new Set(["+", "−", "×"]));
    questions.forEach((q) => {
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThanOrEqual(100);
      if (q.op === "×") {
        expect(q.a).toBeGreaterThanOrEqual(1);
        expect(q.a).toBeLessThanOrEqual(10);
        expect(q.b).toBeGreaterThanOrEqual(1);
        expect(q.b).toBeLessThanOrEqual(10);
      }
    });
    expect(questions.some((q) => q.a === 10 && q.b === 10 && q.op === "×")).toBe(true);
  });

  it.each([1, 2, 3, 4, 5])("keeps five questions at level %i", (level) => {
    expect(makeRound(level, seeded())).toHaveLength(5);
  });
});