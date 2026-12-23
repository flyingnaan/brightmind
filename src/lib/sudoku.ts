import { Rng, shuffle } from "./random";

export interface SudokuShape {
  size: number;
  boxRows: number;
  boxCols: number;
  blanks: number;
}

export const SUDOKU_LEVELS: SudokuShape[] = [
  { size: 4, boxRows: 2, boxCols: 2, blanks: 6 },
  { size: 4, boxRows: 2, boxCols: 2, blanks: 9 },
  { size: 6, boxRows: 2, boxCols: 3, blanks: 14 },
  { size: 6, boxRows: 2, boxCols: 3, blanks: 20 },
  { size: 9, boxRows: 3, boxCols: 3, blanks: 36 },
];

export interface SudokuPuzzle extends SudokuShape {
  /** 0 marks an empty square. */
  puzzle: number[];
  solution: number[];
}

export function candidates(grid: number[], idx: number, s: SudokuShape): number[] {
  const r = Math.floor(idx / s.size);
  const c = idx % s.size;
  const used = new Set<number>();
  for (let i = 0; i < s.size; i++) {
    used.add(grid[r * s.size + i]);
    used.add(grid[i * s.size + c]);
  }
  const br = r - (r % s.boxRows);
  const bc = c - (c % s.boxCols);
  for (let i = 0; i < s.boxRows; i++) for (let j = 0; j < s.boxCols; j++) used.add(grid[(br + i) * s.size + bc + j]);
  const out: number[] = [];
  for (let n = 1; n <= s.size; n++) if (!used.has(n)) out.push(n);
  return out;
}

function fill(grid: number[], s: SudokuShape, rng: Rng): boolean {
  const idx = grid.indexOf(0);
  if (idx === -1) return true;
  for (const n of shuffle(candidates(grid, idx, s), rng)) {
    grid[idx] = n;
    if (fill(grid, s, rng)) return true;
  }
  grid[idx] = 0;
  return false;
}

export function countSolutions(grid: number[], s: SudokuShape, limit = 2): number {
  let best = -1;
  let bestC: number[] = [];
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== 0) continue;
    const c = candidates(grid, i, s);
    if (c.length === 0) return 0;
    if (best === -1 || c.length < bestC.length) {
      best = i;
      bestC = c;
    }
  }
  if (best === -1) return 1;
  let total = 0;
  for (const n of bestC) {
    grid[best] = n;
    total += countSolutions(grid, s, limit - total);
    if (total >= limit) break;
  }
  grid[best] = 0;
  return total;
}

/** A puzzle with exactly one answer. */
export function generateSudoku(level: number, rng: Rng = Math.random): SudokuPuzzle {
  const shape = SUDOKU_LEVELS[Math.min(SUDOKU_LEVELS.length, Math.max(1, level)) - 1];
  const solution = new Array(shape.size * shape.size).fill(0);
  fill(solution, shape, rng);
  const puzzle = [...solution];
  let removed = 0;
  for (const idx of shuffle(puzzle.map((_, i) => i), rng)) {
    if (removed >= shape.blanks) break;
    const keep = puzzle[idx];
    puzzle[idx] = 0;
    if (countSolutions([...puzzle], shape) === 1) removed++;
    else puzzle[idx] = keep;
  }
  return { ...shape, puzzle, solution };
}

/** The easiest square to work out next: the open one with the fewest numbers that could fit. */
export function nextStep(cells: number[], p: SudokuPuzzle): number {
  let best = -1;
  let bestCount = Infinity;
  const clean = cells.map((v, i) => (v === p.solution[i] ? v : 0));
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === p.solution[i]) continue;
    const n = candidates(clean, i, p).length;
    if (n < bestCount) {
      best = i;
      bestCount = n;
    }
  }
  return best;
}
