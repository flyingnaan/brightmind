import { useMemo, useRef, useState, KeyboardEvent } from "react";
import { Eraser } from "lucide-react";
import { cn } from "@/lib/utils";
import { generateSudoku, nextStep } from "@/lib/sudoku";
import { GameBoardCard, GameFooter, GameProps, HintPanel, StatusLine } from "./GameParts";

const CELL_PX: Record<number, number> = { 4: 84, 6: 66, 9: 52 };

export default function SudokuGame({ level, onComplete, report, levelControls }: GameProps) {
  const puzzle = useMemo(() => generateSudoku(level), [level]);
  const { size, boxRows, boxCols, solution } = puzzle;
  const [cells, setCells] = useState(puzzle.puzzle);
  const [selected, setSelected] = useState<number | null>(() => null);
  const [status, setStatus] = useState("Tap a blank square, then choose its number below.");
  const [hint, setHint] = useState<number | null>(null);
  const helped = useRef(false);

  const isGiven = (i: number) => puzzle.puzzle[i] !== 0;
  const left = cells.filter((v, i) => v !== solution[i]).length;
  const selectedOpen = selected !== null && !isGiven(selected);

  const select = (i: number) => {
    setSelected(i);
    if (isGiven(i)) setStatus("That square is already filled in. Tap a blank one.");
    else setStatus("Now choose the number that belongs here.");
  };

  const place = (n: number) => {
    if (!selectedOpen) return;
    const next = [...cells];
    next[selected] = n;
    setCells(next);
    if (hint === selected && n === solution[selected]) setHint(null);
    if (n !== 0) report("move");
    if (n !== 0 && n !== solution[selected]) report("mistake");
    if (n === 0) return setStatus("Cleared. Choose a number when you're ready.");
    if (n !== solution[selected]) return setStatus(`${n} doesn't quite fit there — it's already in that row, column or box. Try another.`);
    if (next.every((v, i) => v === solution[i])) return onComplete(helped.current);
    const upcoming = nextStep(next, puzzle);
    setSelected(upcoming);
    setStatus("Lovely, that fits! We've moved you to a good next square.");
  };

  const help = () => {
    helped.current = true;
    const i = nextStep(cells, puzzle);
    if (i === -1) return;
    if (hint !== i) report("hint");
    setHint(i);
    setSelected(i);
    setStatus("The glowing square is a good one to try next.");
  };

  const showMe = () => {
    if (hint === null) return;
    report("move");
    const next = [...cells];
    next[hint] = solution[hint];
    setCells(next);
    setHint(null);
    if (next.every((v, i) => v === solution[i])) return onComplete(true);
    setSelected(nextStep(next, puzzle));
    setStatus(`That square was ${solution[hint]}. Have a go at the next one.`);
  };

  const onKey = (e: KeyboardEvent) => {
    if (selected === null) return;
    const n = Number(e.key);
    if (n >= 1 && n <= size) return place(n);
    if (e.key === "Backspace" || e.key === "Delete") return place(0);
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -size, ArrowDown: size };
    const by = moves[e.key];
    if (by === undefined) return;
    e.preventDefault();
    const to = selected + by;
    if (to < 0 || to >= cells.length) return;
    if (Math.abs(by) === 1 && Math.floor(to / size) !== Math.floor(selected / size)) return;
    select(to);
  };

  const related = (i: number) => {
    if (selected === null) return false;
    const [r, c, sr, sc] = [Math.floor(i / size), i % size, Math.floor(selected / size), selected % size];
    return r === sr || c === sc || (Math.floor(r / boxRows) === Math.floor(sr / boxRows) && Math.floor(c / boxCols) === Math.floor(sc / boxCols));
  };

  const hintRow = hint !== null ? Math.floor(hint / size) + 1 : 0;
  const hintCol = hint !== null ? (hint % size) + 1 : 0;

  return (
    <>
      <GameFooter onHelp={help} levelControls={levelControls} />
      <GameBoardCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-lg text-muted-foreground">
            Fill each row, column, and box with 1–{size}. Each number appears once.
          </p>
          <p className="font-bold text-secondary">
            {left} {left === 1 ? "square" : "squares"} to go
          </p>
        </div>

        <div
          role="group"
          aria-label="Sudoku board"
          onKeyDown={onKey}
          className="mx-auto mt-6 grid overflow-hidden rounded-2xl border-[3px] border-foreground bg-card"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`, maxWidth: size * CELL_PX[size] }}
        >
          {cells.map((v, i) => {
            const r = Math.floor(i / size);
            const c = i % size;
            const wrong = v !== 0 && v !== solution[i];
            return (
              <button
                key={i}
                type="button"
                onClick={() => select(i)}
                aria-label={`Row ${r + 1}, column ${c + 1}, ${v || "empty"}`}
                aria-pressed={selected === i}
                className={cn(
                  "relative flex aspect-square items-center justify-center border-border font-bold",
                  size === 9 ? "text-xl sm:text-2xl" : "text-3xl",
                  c < size - 1 && ((c + 1) % boxCols === 0 ? "border-r-[3px] border-r-foreground" : "border-r"),
                  r < size - 1 && ((r + 1) % boxRows === 0 ? "border-b-[3px] border-b-foreground" : "border-b"),
                  isGiven(i) ? "bg-muted text-foreground" : "bg-card text-secondary",
                  related(i) && !isGiven(i) && "bg-reasoning",
                  related(i) && isGiven(i) && "bg-hero-line/60",
                  wrong && "bg-numbers text-primary",
                  selected === i && "z-10 bg-accent/40 ring-4 ring-inset ring-secondary",
                  hint === i && "animate-soft-glow z-10",
                )}
              >
                {v || ""}
              </button>
            );
          })}
        </div>

        <div role="group" aria-label="Choose a number" className="mx-auto mt-6 flex max-w-xl flex-wrap justify-center gap-2.5">
          {Array.from({ length: size }, (_, k) => k + 1).map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`Number ${n}`}
              disabled={!selectedOpen}
              onClick={() => place(n)}
              className="h-14 w-14 rounded-xl border border-hero-line bg-reasoning text-2xl font-bold text-secondary transition-colors hover:bg-hero-line disabled:cursor-not-allowed disabled:opacity-45"
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            disabled={!selectedOpen || cells[selected] === 0}
            onClick={() => place(0)}
            className="btn-soft h-14 min-h-0"
          >
            <Eraser className="h-5 w-5" aria-hidden /> Clear
          </button>
        </div>

        {hint !== null && (
          <HintPanel
            text={`Look at row ${hintRow}, column ${hintCol}. Which number from 1 to ${size} is missing from its row, its column and its box?`}
            onShowMe={showMe}
          />
        )}
        <StatusLine>{status}</StatusLine>
      </GameBoardCard>
    </>
  );
}
