import { Rng, randInt } from "./random";

export type Op = "+" | "−" | "×" | "÷";
export interface Question {
  a: number;
  b: number;
  op: Op;
  c?: number;
  op2?: "+" | "−";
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

export function questionText(q: Question): string {
  return `${q.a} ${q.op} ${q.b}${q.c === undefined ? "" : ` ${q.op2} ${q.c}`}`;
}

export function makeQuestion(level: number, rng: Rng = Math.random): Question {
  if (level >= 5) return build(randInt(rng, 3, 12), randInt(rng, 3, 12), "×");
  if (level === 4) {
    const a = randInt(rng, 5, 30);
    const b = randInt(rng, 5, 30);
    if (rng() < 0.5) {
      const c = randInt(rng, 5, Math.min(30, a + b));
      return { a, b, op: "+", c, op2: "−", answer: a + b - c,
        hint: `First add ${a} and ${b} to get ${a + b}. Then subtract ${c}.` };
    }
    const first = Math.max(a, b), second = Math.min(a, b);
    const c = randInt(rng, 5, 30);
    return { a: first, b: second, op: "−", c, op2: "+", answer: first - second + c,
      hint: `First subtract ${second} from ${first} to get ${first - second}. Then add ${c}.` };
  }
  const [min, max] = level <= 1 ? [6, 20] : level === 2 ? [11, 40] : [25, 99];
  const a = randInt(rng, min, max), b = randInt(rng, min, max);
  return rng() < 0.5 ? build(a, b, "+") : build(Math.max(a, b), Math.min(a, b), "−");
}

export function makeRound(level: number, rng: Rng = Math.random): Question[] {
  const out: Question[] = [];
  while (out.length < QUESTIONS_PER_ROUND) {
    const q = makeQuestion(level, rng);
    const last = out[out.length - 1];
    if (last && questionText(last) === questionText(q)) continue;
    out.push(q);
  }
  return out;
}
