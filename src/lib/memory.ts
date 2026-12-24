import { Rng, shuffle } from "./random";

export const MEMORY_LEVELS = [
  { pairs: 6, cols: 4 },
  { pairs: 8, cols: 4 },
  { pairs: 10, cols: 5 },
  { pairs: 12, cols: 6 },
  { pairs: 15, cols: 6 },
];

export const memoryLevel = (level: number) => MEMORY_LEVELS[Math.min(MEMORY_LEVELS.length, Math.max(1, level)) - 1];

/** A shuffled deck: each number is a picture, and each picture appears twice. */
export function buildDeck(level: number, pictureCount: number, rng: Rng = Math.random): number[] {
  const { pairs } = memoryLevel(level);
  const pictures = shuffle(Array.from({ length: pictureCount }, (_, i) => i), rng).slice(0, pairs);
  return shuffle([...pictures, ...pictures], rng);
}

/** A mistake in Memory Match: two cards that do not match, when at least one of them had been turned over before. */
export function isSeenMismatch(seen: ReadonlySet<number>, first: number, second: number): boolean {
  return seen.has(first) || seen.has(second);
}
