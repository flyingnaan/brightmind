import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Minus, PartyPopper, Plus, RotateCcw } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import CoachCard from "@/components/CoachCard";
import MathsGame from "@/components/game/MathsGame";
import MemoryGame from "@/components/game/MemoryGame";
import SpotGame from "@/components/game/SpotGame";
import SudokuGame from "@/components/game/SudokuGame";
import { GameProps } from "@/components/game/GameParts";
import { useProgress } from "@/hooks/use-progress";
import { CoachSuggestion } from "@/lib/coach";
import { getGame } from "@/lib/games";
import { clearNotice, GameId, MAX_LEVEL, progressStore, recordRound, setLevel } from "@/lib/progress";
import { cn } from "@/lib/utils";
import NotFound from "./NotFound";

const SCREENS: Record<GameId, (p: GameProps) => JSX.Element> = { sudoku: SudokuGame, memory: MemoryGame, maths: MathsGame, spot: SpotGame };

type LevelChange = "up" | "down" | null;
interface Track {
  game: GameId;
  level: number;
  startedAt: Date;
  mistakes: number;
  hints: number;
  moved: boolean;
  ended: boolean;
}
const newTrack = (game: GameId, level: number): Track => ({ game, level, startedAt: new Date(), mistakes: 0, hints: 0, moved: false, ended: false });

/** Saves the round being tracked. A round left without a single move is not saved. */
function endRound(t: Track | null, outcome: "completed" | "quit", adapt: boolean): LevelChange {
  if (!t || t.ended || (outcome === "quit" && !t.moved)) return null;
  t.ended = true;
  const ended = new Date();
  let change: LevelChange = null;
  progressStore.update((p) => {
    const result = recordRound(
      p,
      {
        id: crypto.randomUUID(),
        game: t.game,
        level: t.level,
        startedAt: t.startedAt.toISOString(),
        endedAt: ended.toISOString(),
        outcome,
        durationSeconds: Math.max(0, Math.round((ended.getTime() - t.startedAt.getTime()) / 1000)),
        mistakes: t.mistakes,
        hints: t.hints,
      },
      adapt,
    );
    change = result.change;
    return result.progress;
  });
  return change;
}

export default function PlayGame() {
  const { gameId } = useParams();
  const game = getGame(gameId);
  const progress = useProgress();
  const navigate = useNavigate();
  const [round, setRound] = useState(0);
  const [done, setDone] = useState<{ level: number; change: LevelChange } | null>(null);
  const track = useRef<Track | null>(null);
  const id = game?.id;

  // Leaving a round part-way saves it as left unfinished.
  useEffect(() => {
    if (!id) return;
    track.current = newTrack(id, progressStore.get().levels[id]);
    setDone(null);
    return () => {
      endRound(track.current, "quit", true);
    };
  }, [id]);

  if (!game) return <NotFound />;
  const level = progress.levels[game.id];
  const Screen = SCREENS[game.id];
  const Icon = game.icon;

  const notice = done ? undefined : progress.notice[game.id];

  const restart = () => {
    track.current = newTrack(game.id, progressStore.get().levels[game.id]);
    setDone(null);
    setRound((r) => r + 1);
  };
  const playHarder = () => {
    if (!done || done.level >= MAX_LEVEL) return;
    progressStore.update((p) => setLevel(p, game.id, done.level + 1));
    restart();
  };
  // The coach's idea is the player's choice too: it sets that game's level and starts it.
  const tryCoach = (s: CoachSuggestion) => {
    if (progressStore.get().levels[s.game] !== s.level) progressStore.update((p) => setLevel(p, s.game, s.level));
    if (s.game === game.id) restart();
    else navigate(`/play/${s.game}`);
  };
  // The player's own choice decides the level, so the round they were in does not feed the level rules.
  const change = (by: number) => {
    endRound(track.current, "quit", false);
    progressStore.update((p) => setLevel(p, game.id, level + by));
    restart();
  };
  const complete = () => {
    const result = endRound(track.current, "completed", true);
    progressStore.update((p) => clearNotice(p, game.id));
    setDone({ level, change: result });
  };
  const report: GameProps["report"] = (what) => {
    const t = track.current;
    if (!t || t.ended) return;
    if (what === "mistake") t.mistakes++;
    else if (what === "hint") t.hints++;
    else if (!t.moved) {
      t.moved = true;
      progressStore.update((p) => clearNotice(p, game.id));
    }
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
          <>
          <section className="card-soft animate-gentle-pop p-8 text-center sm:p-12" role="status">
            <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-accent">
              <PartyPopper className="h-10 w-10" aria-hidden />
            </span>
            <h2 className="mt-6 text-4xl tracking-tighter">Lovely! You finished it.</h2>
            <p className="mx-auto mt-3 max-w-lg text-xl text-muted-foreground">
              Today is counted on your calendar.{" "}
              {done.change === "up"
                ? `You’re doing so well that your next game is Level ${level}.`
                : done.change === "down"
                  ? `Let’s try a gentler one next: Level ${level}. You can choose harder any time.`
                  : `Your next game stays at Level ${level}.`}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button type="button" className="btn-play" onClick={restart}>
                <RotateCcw className="h-6 w-6" aria-hidden /> Play again
              </button>
              {done.level < MAX_LEVEL && (
                <button type="button" className="btn-play" onClick={playHarder}>
                  <Plus className="h-6 w-6" aria-hidden /> Play harder
                </button>
              )}
              <Link to="/games" className="btn-soft min-h-[3.75rem]">
                Choose another game
              </Link>
              <Link to="/progress" className="btn-soft min-h-[3.75rem]">
                See my progress
              </Link>
            </div>
          </section>
          <CoachCard game={game.id} level={done.level} onTry={tryCoach} />
          </>
        ) : (
          <>
            {notice && (
              <p role="status" className="mb-5 rounded-2xl border border-hero-line bg-hero px-5 py-4 text-lg">
                {notice === "down"
                  ? `Let’s try a gentler one. This game is now Level ${level} — you can choose harder any time.`
                  : `You’ve been doing so well that this game is now Level ${level}. You can choose easier any time.`}
              </p>
            )}
            <Screen key={`${game.id}-${level}-${round}`} level={level} onComplete={complete} report={report} levelControls={levelControls} />
          </>
        )}
      </div>
      <p className="mt-8 text-center text-muted-foreground">No timer. Take a breath, take a break, take your time.</p>
    </div>
  );
}
