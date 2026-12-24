/**
 * Every number that decides when a level changes lives here.
 * Speed is never used: there are no time limits anywhere.
 */
export const GAME_IDS = ["sudoku", "memory", "maths", "spot"] as const;
export type GameId = (typeof GAME_IDS)[number];
export const MAX_LEVEL = 5;

/** This many clean rounds in a row moves up a level; this many hard rounds in a row moves down. */
export const ROUNDS_IN_A_ROW = 2;

/** A round with this many hints or more counts as a hard round. A clean round uses no hints. */
export const HARD_HINTS = 3;

/**
 * Mistakes allowed, per game and level (index 0 is Level 1).
 * clean: at most this many mistakes still counts as a clean round.
 * hard: this many mistakes or more counts as a hard round.
 *
 * A mistake is: Sudoku = a wrong number entered; Memory Match = a mismatch that
 * includes a card already seen; Quick Maths = a wrong answer; Spot It = a wrong picture tapped.
 */
export const MISTAKE_LIMITS: Record<GameId, { clean: number; hard: number }[]> = {
  sudoku: [
    { clean: 1, hard: 4 },
    { clean: 2, hard: 5 },
    { clean: 2, hard: 6 },
    { clean: 3, hard: 8 },
    { clean: 3, hard: 10 },
  ],
  memory: [
    { clean: 2, hard: 6 },
    { clean: 3, hard: 8 },
    { clean: 4, hard: 10 },
    { clean: 5, hard: 12 },
    { clean: 6, hard: 15 },
  ],
  maths: [
    { clean: 1, hard: 4 },
    { clean: 1, hard: 4 },
    { clean: 1, hard: 4 },
    { clean: 1, hard: 4 },
    { clean: 1, hard: 4 },
  ],
  spot: [
    { clean: 1, hard: 4 },
    { clean: 1, hard: 4 },
    { clean: 1, hard: 4 },
    { clean: 1, hard: 4 },
    { clean: 1, hard: 4 },
  ],
};
