export const GAME_IDS = ["sudoku", "memory", "maths", "spot"] as const;
export type GameId = (typeof GAME_IDS)[number];
export const MAX_LEVEL = 5;

export interface Progress {
  days: string[];
  levels: Record<GameId, number>;
  finished: Record<GameId, number>;
  best: Record<GameId, number>;
}

const perGame = (n: number): Record<GameId, number> => ({ sudoku: n, memory: n, maths: n, spot: n });

export const emptyProgress = (): Progress => ({ days: [], levels: perGame(1), finished: perGame(0), best: perGame(0) });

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

/** Finishing a game counts the day. Without help the next game is one level up; with help the level stays. */
export function recordWin(p: Progress, game: GameId, level: number, today: string, helped: boolean): Progress {
  const days = p.days.includes(today) ? p.days : [...p.days, today];
  const next = helped ? level : clampLevel(level + 1);
  return {
    days,
    levels: { ...p.levels, [game]: next },
    finished: { ...p.finished, [game]: p.finished[game] + 1 },
    best: { ...p.best, [game]: Math.max(p.best[game], level) },
  };
}

export function setLevel(p: Progress, game: GameId, level: number): Progress {
  return { ...p, levels: { ...p.levels, [game]: clampLevel(level) } };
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

const KEY = "brightmind-progress-v1";
let state: Progress | null = null;
const listeners = new Set<() => void>();

function load(): Progress {
  const base = emptyProgress();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!raw || typeof raw !== "object") return base;
    const merge = (k: "levels" | "finished" | "best") => ({ ...base[k], ...(raw[k] || {}) });
    return { days: Array.isArray(raw.days) ? raw.days : [], levels: merge("levels"), finished: merge("finished"), best: merge("best") };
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
    state = fn(progressStore.get());
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage unavailable: keep progress for this visit only */
    }
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
