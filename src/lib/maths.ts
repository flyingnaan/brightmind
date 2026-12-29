import { Rng, randInt } from "./random";

export type Op = "+" | "−" | "×" | "÷";
export interface Question {
  a: number;
  b: number;
  op: Op;
  answer: number;
  hint: string;
}

export const QUESTIONS_PER_ROUND = 5;

function build(a: number, b: number, op: Op): Question {
  switch (op) {
    case "+":
      return { a, b, op, answer: a + b, hint: `Start at ${Math.max(a, b)} and count on ${Math.min(a, b)}.` };
    case "−":
      return { a, b, op, answer: a - b, hint: `Start at ${a} and count back ${b}.` };
    case "×":
      return { a, b, op, answer: a * b, hint: `Think of ${a} groups of ${b}.` };
    default:
      return { a, b, op, answer: a / b, hint: `How many ${b}s make ${a}?` };
  }
}

function addSub(rng: Rng, max: number): Question {
  if (rng() < 0.5) {
    const a = randInt(rng, 1, max - 1);
    return build(a, randInt(rng, 1, max - a), "+");
  }
  const a = randInt(rng, 2, max);
  return build(a, randInt(rng, 1, a - 1), "−");
}

export function makeQuestion(level: number, rng: Rng = Math.random): Question {
  if (level <= 1) {
    const a = randInt(rng, 6, 20);
    const b = randInt(rng, 6, 20);
    return rng() < 0.5 ? build(a, b, "+") : build(Math.max(a, b), Math.min(a, b), "−");
  }
  if (level === 2) return addSub(rng, 50);
  if (level >= 4 && rng() < 0.5) return build(randInt(rng, 1, 10), randInt(rng, 1, 10), "×");
  // Both operands are two-digit numbers, with sums no greater than 100.
  if (rng() < 0.5) {
    const a = randInt(rng, 10, 90);
    return build(a, randInt(rng, 10, 100 - a), "+");
  }
  const a = randInt(rng, 10, 99);
  return build(a, randInt(rng, 10, a), "−");
}

export function makeRound(level: number, rng: Rng = Math.random): Question[] {
  const out: Question[] = [];
  while (out.length < QUESTIONS_PER_ROUND) {
    const q = makeQuestion(level, rng);
    const last = out[out.length - 1];
    if (last && last.a === q.a && last.b === q.b && last.op === q.op) continue;
    out.push(q);
  }
  return out;
}
