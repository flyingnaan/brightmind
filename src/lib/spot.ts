import { Rng, randInt } from "./random";

export type SpotKind = "different" | "upside-down" | "sideways" | "mirrored";

export const SPOT_LEVELS: { cols: number; kind: SpotKind }[] = [
  { cols: 3, kind: "different" },
  { cols: 4, kind: "different" },
  { cols: 4, kind: "upside-down" },
  { cols: 5, kind: "sideways" },
  { cols: 6, kind: "mirrored" },
];

export const ROUNDS_PER_GAME = 5;

/** Pictures used when one is turned upside down or on its side. */
export const TURNABLE_PICTURES = ["Key", "Fish", "Bird", "Leaf", "Umbrella", "Bell", "Cat", "Dog"] as const;
export type TurnablePicture = (typeof TURNABLE_PICTURES)[number];

/**
 * Pictures that look clearly different when flipped left to right.
 * Symmetrical pictures (bell, cat, dog, umbrella) look the same mirrored, so they are never used for "faces the other way".
 */
export const MIRROR_SAFE_PICTURES: readonly TurnablePicture[] = ["Key", "Fish", "Bird"];

export interface SpotRound {
  cols: number;
  count: number;
  kind: SpotKind;
  oddIndex: number;
  /** Which picture set to use; the screen picks it modulo its own list. */
  picture: number;
}

export function makeSpotRound(level: number, rng: Rng = Math.random): SpotRound {
  const { cols, kind } = SPOT_LEVELS[Math.min(SPOT_LEVELS.length, Math.max(1, level)) - 1];
  const count = cols * cols;
  return { cols, count, kind, oddIndex: randInt(rng, 0, count - 1), picture: randInt(rng, 0, 999) };
}

/** The picture a turned round shows; "faces the other way" rounds only pick from the mirror-safe set. */
export function turnedPicture(round: Pick<SpotRound, "kind" | "picture">): TurnablePicture {
  const set: readonly TurnablePicture[] = round.kind === "mirrored" ? MIRROR_SAFE_PICTURES : TURNABLE_PICTURES;
  return set[round.picture % set.length];
}

/** A gentle pointer: which part of the grid holds the odd one. */
export function spotArea(round: SpotRound): string {
  const row = Math.floor(round.oddIndex / round.cols);
  const col = round.oddIndex % round.cols;
  const third = (n: number, a: string, b: string, c: string) => (n < round.cols / 3 ? a : n >= (2 * round.cols) / 3 ? c : b);
  return `${third(row, "top", "middle", "bottom")} rows, towards the ${third(col, "left", "middle", "right")}`;
}
