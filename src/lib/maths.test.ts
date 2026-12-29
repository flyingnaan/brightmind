import { describe, expect, it } from "vitest";
import { makeQuestion, makeRound, questionText } from "./maths";

const seeded = () => {
  let seed = 731;
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
};

describe("Quick Maths difficulty", () => {
  it.each([[1, 6, 20], [2, 11, 40], [3, 25, 99]])("level %i uses both numbers from %i to %i", (level, min, max) => {
    const rng = seeded();
    const questions = Array.from({ length: 2000 }, () => makeQuestion(level, rng));
    expect(new Set(questions.map(q => q.op))).toEqual(new Set(["+", "−"]));
    for (const q of questions) {
      for (const n of [q.a, q.b]) {
        expect(n).toBeGreaterThanOrEqual(min);
        expect(n).toBeLessThanOrEqual(max);
      }
      expect(q.c).toBeUndefined();
      expect(q.answer).toBe(q.op === "+" ? q.a + q.b : q.a - q.b);
      expect(q.answer).toBeGreaterThanOrEqual(0);
    }
    const operands = questions.flatMap(q => [q.a, q.b]);
    expect(Math.min(...operands)).toBe(min);
    expect(Math.max(...operands)).toBe(max);
  });

  it("level 4 uses three numbers from 5 to 30, with both signs and no negative answer", () => {
    const rng = seeded();
    const questions = Array.from({ length: 2000 }, () => makeQuestion(4, rng));
    expect(new Set(questions.map(q => q.op))).toEqual(new Set(["+", "−"]));
    for (const q of questions) {
      for (const n of [q.a, q.b, q.c!]) {
        expect(n).toBeGreaterThanOrEqual(5);
        expect(n).toBeLessThanOrEqual(30);
      }
      expect(q.op2).toBe(q.op === "+" ? "−" : "+");
      const subtotal = q.op === "+" ? q.a + q.b : q.a - q.b;
      expect(q.answer).toBe(q.op2 === "+" ? subtotal + q.c! : subtotal - q.c!);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.hint).toContain(String(q.c));
      expect(questionText(q)).toBe(`${q.a} ${q.op} ${q.b} ${q.op2} ${q.c}`);
    }
  });

  it("level 5 uses only times tables from 3 to 12", () => {
    const rng = seeded();
    const questions = Array.from({ length: 2000 }, () => makeQuestion(5, rng));
    for (const q of questions) {
      expect(q.op).toBe("×");
      for (const n of [q.a, q.b]) {
        expect(n).toBeGreaterThanOrEqual(3);
        expect(n).toBeLessThanOrEqual(12);
      }
      expect(q.c).toBeUndefined();
      expect(q.answer).toBe(q.a * q.b);
    }
    expect(questions.some(q => q.a === 12 && q.b === 12 && q.answer === 144)).toBe(true);
  });

  it.each([1, 2, 3, 4, 5])("keeps five questions at level %i", level => {
    expect(makeRound(level, seeded())).toHaveLength(5);
  });
});
