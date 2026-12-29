import { GAME_IDS, GameId, MAX_LEVEL } from "./difficulty-config";
import { classifyRound, LevelChange, nextLevelState } from "./difficulty";

export { GAME_IDS, MAX_LEVEL };
export type { GameId };

/** One round of one game. Rounds left without a single move are never recorded. */
export interface RoundRecord {
  id: string;
  game: GameId;
  level: number;
  startedAt: string;
  endedAt: string;
  outcome: "completed" | "quit";
  durationSeconds: number;
  mistakes: number;
  hints: number;
  /** True once the round is saved to the player's account. */
  synced?: boolean;
}

export interface CloudLevel {
  game: GameId;
  level: number;
  clean: number;
  hard: number;
  updatedAt: string;
}

export interface Progress {
  days: string[];
  levels: Record<GameId, number>;
  finished: Record<GameId, number>;
  best: Record<GameId, number>;
  streaks: Record<GameId, { clean: number; hard: number }>;
  /** When each game's level was last set, to decide which copy is newer when signing in. */
  levelAt: Record<GameId, string | null>;
  /** Games whose level is not yet saved to the account. */
  dirty: GameId[];
  rounds: RoundRecord[];
  /** A level change the player has not been told about yet. */
  notice: Partial<Record<GameId, "up" | "down">>;
  /** The account this device's data belongs to, once someone has signed in. */
  owner: string | null;
}

const perGame = <T,>(make: () => T): Record<GameId, T> => ({ sudoku: make(), memory: make(), maths: make(), spot: make() });

export const emptyProgress = (): Progress => ({
  days: [],
  levels: perGame(() => 1),
  finished: perGame(() => 0),
  best: perGame(() => 0),
  streaks: perGame(() => ({ clean: 0, hard: 0 })),
  levelAt: perGame(() => null),
  dirty: [],
  rounds: [],
  notice: {},
  owner: null,
});

const maxPerGame = (a: Record<GameId, number>, b: Record<GameId, number>): Record<GameId, number> => ({
  sudoku: Math.max(a.sudoku, b.sudoku),
  memory: Math.max(a.memory, b.memory),
  maths: Math.max(a.maths, b.maths),
  spot: Math.max(a.spot, b.spot),
});

export const clampLevel = (n: number) => Math.min(MAX_LEVEL, Math.max(1, Math.round(n) || 1));

export function dateKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function shiftKey(key: string, by: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return dateKey(new Date(y, m - 1, d + by));
}

const without = <T extends object>(o: T, k: keyof T): T => {
  const next = { ...o };
  delete next[k];
  return next;
};

/**
 * Saves a finished or quit round. A completed round counts the day.
 * With adapt on, the round also feeds the level rules; it is off when the player
 * chose easier or harder themselves, because their choice decides the level.
 */
export function recordRound(p: Progress, r: RoundRecord, adapt = true): { progress: Progress; change: LevelChange } {
  const g = r.game;
  const completed = r.outcome === "completed";
  const day = dateKey(new Date(r.endedAt));
  let next: Progress = {
    ...p,
    days: completed && !p.days.includes(day) ? [...p.days, day] : p.days,
    finished: completed ? { ...p.finished, [g]: p.finished[g] + 1 } : p.finished,
    best: completed ? { ...p.best, [g]: Math.max(p.best[g], r.level) } : p.best,
    rounds: [...p.rounds, { ...r, synced: false }],
  };
  if (!adapt) return { progress: next, change: null };
  const s = nextLevelState({ level: p.levels[g], ...p.streaks[g] }, classifyRound(g, r.level, r));
  next = {
    ...next,
    levels: { ...p.levels, [g]: s.level },
    streaks: { ...p.streaks, [g]: { clean: s.clean, hard: s.hard } },
    levelAt: { ...p.levelAt, [g]: r.endedAt },
    dirty: p.dirty.includes(g) ? p.dirty : [...p.dirty, g],
    notice: s.change ? { ...p.notice, [g]: s.change } : without(p.notice, g),
  };
  return { progress: next, change: s.change };
}

/** The player's own choice of easier or harder. It starts the count of rounds in a row again. */
export function setLevel(p: Progress, game: GameId, level: number, at: string = new Date().toISOString()): Progress {
  return {
    ...p,
    levels: { ...p.levels, [game]: clampLevel(level) },
    streaks: { ...p.streaks, [game]: { clean: 0, hard: 0 } },
    levelAt: { ...p.levelAt, [game]: at },
    dirty: p.dirty.includes(game) ? p.dirty : [...p.dirty, game],
    notice: without(p.notice, game),
  };
}

export function clearNotice(p: Progress, game: GameId): Progress {
  return p.notice[game] ? { ...p, notice: without(p.notice, game) } : p;
}

/**
 * Joins what is on this device with what the account already holds.
 * Rounds are matched by id, so nothing is counted twice. For each game the
 * more recently set level wins. Data left by a different account is not carried over.
 */
export function mergeCloud(local: Progress, userId: string, cloudRounds: RoundRecord[], cloudLevels: CloudLevel[]): Progress {
  const base = local.owner && local.owner !== userId ? emptyProgress() : local;
  const byId = new Map<string, RoundRecord>();
  for (const r of base.rounds) byId.set(r.id, r);
  for (const r of cloudRounds) byId.set(r.id, { ...r, synced: true });
  const rounds = [...byId.values()].sort((a, b) => a.endedAt.localeCompare(b.endedAt));

  const days = new Set(base.days);
  const finished = perGame(() => 0);
  const best = perGame(() => 0);
  for (const r of rounds) {
    if (r.outcome !== "completed") continue;
    days.add(dateKey(new Date(r.endedAt)));
    finished[r.game]++;
    best[r.game] = Math.max(best[r.game], r.level);
  }

  const levels = { ...base.levels };
  const streaks = { ...base.streaks };
  const levelAt = { ...base.levelAt };
  const dirty = new Set<GameId>(base.dirty);
  for (const g of GAME_IDS) {
    const cloud = cloudLevels.find((c) => c.game === g);
    if (cloud && (!levelAt[g] || cloud.updatedAt > levelAt[g])) {
      levels[g] = clampLevel(cloud.level);
      streaks[g] = { clean: cloud.clean, hard: cloud.hard };
      levelAt[g] = cloud.updatedAt;
      dirty.delete(g);
    } else if (levelAt[g] || levels[g] > 1) {
      dirty.add(g);
    }
  }

  return {
    ...base,
    owner: userId,
    rounds,
    days: [...days].sort(),
    levels,
    streaks,
    levelAt,
    dirty: [...dirty],
    finished: maxPerGame(finished, base.finished),
    best: maxPerGame(best, base.best),
  };
}

/** Marks rounds and levels as saved to the account. A level changed since it was sent stays unsaved. */
export function markSynced(p: Progress, roundIds: string[], sentLevelAt: Partial<Record<GameId, string | null>>): Progress {
  const ids = new Set(roundIds);
  return {
    ...p,
    rounds: p.rounds.map((r) => (ids.has(r.id) ? { ...r, synced: true } : r)),
    dirty: p.dirty.filter((g) => !(g in sentLevelAt) || sentLevelAt[g] !== p.levelAt[g]),
  };
}

/** Days in a row, ending today, or yesterday when today has not been played yet. */
export function currentStreak(days: string[], today: string): number {
  const set = new Set(days);
  let cursor = set.has(today) ? today : shiftKey(today, -1);
  let n = 0;
  while (set.has(cursor)) {
    n++;
    cursor = shiftKey(cursor, -1);
  }
  return n;
}

export function longestStreak(days: string[]): number {
  const set = new Set(days);
  let best = 0;
  for (const d of set) {
    if (set.has(shiftKey(d, -1))) continue;
    let n = 1;
    let cursor = shiftKey(d, 1);
    while (set.has(cursor)) {
      n++;
      cursor = shiftKey(cursor, 1);
    }
    best = Math.max(best, n);
  }
  return best;
}

/** Days played in the week (Monday to Sunday) that contains today. */
export function daysThisWeek(days: string[], today: string): number {
  const [y, m, d] = today.split("-").map(Number);
  const monday = shiftKey(today, -((new Date(y, m - 1, d).getDay() + 6) % 7));
  const set = new Set(days);
  let n = 0;
  for (let i = 0; i < 7; i++) if (set.has(shiftKey(monday, i))) n++;
  return n;
}

/** Home's Monday-to-Sunday summary, using local calendar dates for completed rounds. */
export function weeklySummary(p: Progress, today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const monday = shiftKey(today, -((new Date(y, m - 1, d).getDay() + 6) % 7));
  const played = new Set(p.days);
  const days = Array.from({ length: 7 }, (_, i) => {
    const key = shiftKey(monday, i);
    return { key, played: played.has(key) };
  });
  const keys = new Set(days.map((day) => day.key));
  return {
    days,
    daysPlayed: days.filter((day) => day.played).length,
    gamesFinished: p.rounds.filter((round) => round.outcome === "completed" && keys.has(dateKey(new Date(round.endedAt)))).length,
  };
}

export function daysThisMonth(days: string[], today: string): number {
  return new Set(days.filter((d) => d.slice(0, 7) === today.slice(0, 7))).size;
}

/** The level of each of a game's most recent rounds, oldest first, for the level-over-time chart. */
export function levelHistory(rounds: RoundRecord[], game: GameId, max = 20): { round: number; level: number }[] {
  const mine = rounds.filter((r) => r.game === game);
  const from = Math.max(0, mine.length - max);
  return mine.slice(from).map((r, i) => ({ round: from + i + 1, level: r.level }));
}

/** The level of each of a game's most recent rounds with when it ended, oldest first, for the "levels over time" charts. */
export function levelTimeline(rounds: RoundRecord[], game: GameId, max = 20): { endedAt: string; level: number }[] {
  return rounds
    .filter((r) => r.game === game)
    .sort((a, b) => a.endedAt.localeCompare(b.endedAt))
    .slice(-max)
    .map((r) => ({ endedAt: r.endedAt, level: r.level }));
}

const KEY = "brightmind-progress-v1";
let state: Progress | null = null;
const listeners = new Set<() => void>();

function load(): Progress {
  const base = emptyProgress();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!raw || typeof raw !== "object") return base;
    const merge = <K extends "levels" | "finished" | "best" | "streaks" | "levelAt">(k: K): Progress[K] => ({ ...base[k], ...(raw[k] || {}) });
    return {
      days: Array.isArray(raw.days) ? raw.days : [],
      levels: merge("levels"),
      finished: merge("finished"),
      best: merge("best"),
      streaks: merge("streaks"),
      levelAt: merge("levelAt"),
      dirty: Array.isArray(raw.dirty) ? raw.dirty : [],
      rounds: Array.isArray(raw.rounds) ? raw.rounds : [],
      notice: raw.notice && typeof raw.notice === "object" ? raw.notice : {},
      owner: typeof raw.owner === "string" ? raw.owner : null,
    };
  } catch {
    return base;
  }
}

export const progressStore = {
  get(): Progress {
    if (!state) state = load();
    return state;
  },
  update(fn: (p: Progress) => Progress) {
    const next = fn(progressStore.get());
    if (next === state) return;
    state = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage unavailable: keep progress for this visit only */
    }
    listeners.forEach((l) => l());
  },
  /** Removes everything kept on this device. */
  reset() {
    // Do not report success or discard the visible state if stored data could not be removed.
    localStorage.removeItem(KEY);
    state = emptyProgress();
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
