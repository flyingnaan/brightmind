import { GameId, HARD_HINTS, MAX_LEVEL, MISTAKE_LIMITS, ROUNDS_IN_A_ROW } from "./difficulty-config";

export type RoundKind = "clean" | "hard" | "steady";
export type LevelChange = "up" | "down" | null;

export interface RoundResult {
  outcome: "completed" | "quit";
  mistakes: number;
  hints: number;
}

export interface LevelState {
  level: number;
  clean: number;
  hard: number;
}

/** A quit here always means the player had already made a move; rounds left untouched are never recorded. */
export function classifyRound(game: GameId, level: number, r: RoundResult): RoundKind {
  const limits = MISTAKE_LIMITS[game][Math.min(MAX_LEVEL, Math.max(1, level)) - 1];
  if (r.outcome === "quit" || r.hints >= HARD_HINTS || r.mistakes >= limits.hard) return "hard";
  if (r.hints === 0 && r.mistakes <= limits.clean) return "clean";
  return "steady";
}

/** Two clean rounds in a row go up, two hard rounds in a row go down, anything else stays. A change starts the count again. */
export function nextLevelState(s: LevelState, kind: RoundKind): LevelState & { change: LevelChange } {
  const clean = kind === "clean" ? s.clean + 1 : 0;
  const hard = kind === "hard" ? s.hard + 1 : 0;
  if (clean >= ROUNDS_IN_A_ROW && s.level < MAX_LEVEL) return { level: s.level + 1, clean: 0, hard: 0, change: "up" };
  if (hard >= ROUNDS_IN_A_ROW && s.level > 1) return { level: s.level - 1, clean: 0, hard: 0, change: "down" };
  return { level: s.level, clean: Math.min(clean, ROUNDS_IN_A_ROW), hard: Math.min(hard, ROUNDS_IN_A_ROW), change: null };
}
