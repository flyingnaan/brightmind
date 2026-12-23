import { useState } from "react";
import { ArrowLeft, Minus, PartyPopper, Plus, RotateCcw } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import MathsGame from "@/components/game/MathsGame";
import MemoryGame from "@/components/game/MemoryGame";
import SpotGame from "@/components/game/SpotGame";
import SudokuGame from "@/components/game/SudokuGame";
import { GameProps } from "@/components/game/GameParts";
import { useProgress } from "@/hooks/use-progress";
import { getGame } from "@/lib/games";
import { dateKey, GameId, MAX_LEVEL, progressStore, recordWin, setLevel } from "@/lib/progress";
import { cn } from "@/lib/utils";
import NotFound from "./NotFound";

const SCREENS: Record<GameId, (p: GameProps) => JSX.Element> = { sudoku: SudokuGame, memory: MemoryGame, maths: MathsGame, spot: SpotGame };

export default function PlayGame() {
  const { gameId } = useParams();
  const game = getGame(gameId);
  const progress = useProgress();
  const [round, setRound] = useState(0);
  const [done, setDone] = useState<{ level: number; helped: boolean } | null>(null);

  if (!game) return <NotFound />;
  const level = progress.levels[game.id];
  const Screen = SCREENS[game.id];
  const Icon = game.icon;

  const restart = () => {
    setDone(null);
    setRound((r) => r + 1);
  };
  const change = (by: number) => {
    progressStore.update((p) => setLevel(p, game.id, level + by));
    restart();
  };
  const complete = (helped: boolean) => {
    progressStore.update((p) => recordWin(p, game.id, level, dateKey(new Date()), helped));
    setDone({ level, helped });
  };

  const levelControls = (
    <div className="flex gap-3">
      <button type="button" className="btn-soft" disabled={level <= 1} onClick={() => change(-1)}>
        <Minus className="h-5 w-5" aria-hidden /> Easier
      </button>
      <button type="button" className="btn-soft" disabled={level >= MAX_LEVEL} onClick={() => change(1)}>
        <Plus className="h-5 w-5" aria-hidden /> Harder
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex items-center justify-between gap-3">
        <Link to="/games" className="btn-soft">
          <ArrowLeft className="h-5 w-5" aria-hidden /> Back
        </Link>
        <p className="text-right text-lg text-muted-foreground">Your pace. Your little moment.</p>
      </div>

      <div className="mt-7 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className={cn("flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border", game.tint, game.ink)}>
            <Icon className="h-8 w-8" aria-hidden />
          </span>
          <div>
            <p className="eyebrow text-secondary">{game.skill}</p>
            <h1 className="text-4xl tracking-tighter">{game.name}</h1>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-reasoning px-5 py-2.5 text-lg font-bold text-secondary">Level {done ? done.level : level}</span>
      </div>

      <div className="mt-7">
        {done ? (
          <section className="card-soft animate-gentle-pop p-8 text-center sm:p-12" role="status">
            <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-accent">
              <PartyPopper className="h-10 w-10" aria-hidden />
            </span>
            <h2 className="mt-6 text-4xl tracking-tighter">Lovely! You finished it.</h2>
            <p className="mx-auto mt-3 max-w-lg text-xl text-muted-foreground">
              Today is counted on your calendar.{" "}
              {level > done.level
                ? `You did that all by yourself, so your next game is Level ${level}.`
                : done.helped
                  ? `A little help is always fine. Your next game stays at Level ${level}.`
                  : "You’re at the top level — wonderful."}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button type="button" className="btn-play" onClick={restart}>
                <RotateCcw className="h-6 w-6" aria-hidden /> Play again
              </button>
              <Link to="/games" className="btn-soft min-h-[3.75rem]">
                Choose another game
              </Link>
              <Link to="/progress" className="btn-soft min-h-[3.75rem]">
                See my progress
              </Link>
            </div>
          </section>
        ) : (
          <Screen key={`${game.id}-${level}-${round}`} level={level} onComplete={complete} levelControls={levelControls} />
        )}
      </div>
      <p className="mt-8 text-center text-muted-foreground">No timer. Take a breath, take a break, take your time.</p>
    </div>
  );
}
