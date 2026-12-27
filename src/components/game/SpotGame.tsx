import { useEffect, useMemo, useRef, useState } from "react";
import { Apple, Bell, Bird, Cat, Dog, Fish, Heart, Key, Leaf, LucideIcon, Moon, Star, Sun, Umbrella } from "lucide-react";
import { cn } from "@/lib/utils";
import { makeSpotRound, ROUNDS_PER_GAME, spotArea, SpotKind, turnedPicture, TurnablePicture } from "@/lib/spot";
import { GameBoardCard, GameFooter, GameProps, HintPanel, StatusLine } from "./GameParts";

const PAIRS: [LucideIcon, LucideIcon][] = [[Moon, Sun], [Heart, Star], [Apple, Leaf], [Cat, Dog], [Bell, Key], [Fish, Bird]];
const TURNABLE: Record<TurnablePicture, LucideIcon> = { Key, Fish, Bird, Leaf, Umbrella, Bell, Cat, Dog };
const TWIST: Record<SpotKind, string> = { different: "", "upside-down": "rotate-180", sideways: "rotate-90", mirrored: "-scale-x-100" };
const INTRO: Record<SpotKind, string> = {
  different: "One picture is different from the rest. Tap it.",
  "upside-down": "One picture is upside down. Tap it.",
  sideways: "One picture is turned on its side. Tap it.",
  mirrored: "One picture faces the other way. Tap it.",
};

export default function SpotGame({ level, onComplete, report, levelControls }: GameProps) {
  const rounds = useMemo(() => Array.from({ length: ROUNDS_PER_GAME }, () => makeSpotRound(level)), [level]);
  const [index, setIndex] = useState(0);
  const [found, setFound] = useState(false);
  const [missed, setMissed] = useState<number[]>([]);
  const [hint, setHint] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [status, setStatus] = useState("Look carefully. There's no hurry.");
  const helped = useRef(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const round = rounds[index];
  const different = round.kind === "different";
  const [Common, OddIcon] = different ? PAIRS[round.picture % PAIRS.length] : [TURNABLE[turnedPicture(round)], TURNABLE[turnedPicture(round)]];

  const tap = (i: number) => {
    if (found) return;
    report("move");
    if (i !== round.oddIndex) {
      if (!missed.includes(i)) report("mistake");
      setMissed([...missed, i]);
      return setStatus("Not that one — keep looking, no rush.");
    }
    setFound(true);
    setHint(false);
    setStatus("You spotted it!");
    timer.current = window.setTimeout(() => {
      if (index + 1 === ROUNDS_PER_GAME) return onComplete(helped.current);
      setIndex(index + 1);
      setFound(false);
      setMissed([]);
      setReveal(false);
      setStatus("Here's the next one.");
    }, 1300);
  };

  return (
    <>
      <GameFooter onHelp={() => { if (!found) { if (!hint) report("hint"); helped.current = true; setHint(true); } }} levelControls={levelControls} />
      <GameBoardCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-lg text-muted-foreground">{INTRO[round.kind]}</p>
          <p className="font-bold text-plum">
            Picture {index + 1} of {ROUNDS_PER_GAME}
          </p>
        </div>
        <div
          role="group"
          aria-label="Pictures"
          className="mx-auto mt-6 grid gap-2"
          style={{ gridTemplateColumns: `repeat(${round.cols}, minmax(0, 1fr))`, maxWidth: round.cols * 96 }}
        >
          {Array.from({ length: round.count }, (_, i) => {
            const odd = i === round.oddIndex;
            const Icon = odd ? OddIcon : Common;
            return (
              <button
                key={`${index}-${i}`}
                type="button"
                onClick={() => tap(i)}
                aria-label={`Picture ${i + 1}`}
                data-odd={odd || undefined}
                data-picture={different ? undefined : turnedPicture(round)}
                className={cn(
                  "flex aspect-square items-center justify-center rounded-2xl border border-plum/20 bg-speed text-plum transition-colors hover:bg-card",
                  missed.includes(i) && "bg-muted opacity-50",
                  odd && found && "border-leaf bg-memory text-leaf",
                  odd && reveal && !found && "animate-soft-glow",
                )}
              >
                <Icon className={cn("h-8 w-8 sm:h-10 sm:w-10", odd && TWIST[round.kind])} aria-hidden />
              </button>
            );
          })}
        </div>
        {hint && !found && <HintPanel text={`Try looking in the ${spotArea(round)}.`} onShowMe={() => { setReveal(true); setHint(false); setStatus("It's the glowing one. Tap it to carry on."); }} />}
        <StatusLine>{status}</StatusLine>
      </GameBoardCard>
    </>
  );
}
