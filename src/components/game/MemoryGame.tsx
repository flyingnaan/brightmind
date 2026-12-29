import { useEffect, useMemo, useRef, useState } from "react";
import { Anchor, Apple, Bell, Bird, Brain, Cat, Cloud, Dog, Fish, Flower2, Gift, Heart, Key, Leaf, Moon, Music, Star, Sun, Umbrella } from "lucide-react";
import { cn } from "@/lib/utils";
import { buildDeck, isSeenMismatch, memoryLevel } from "@/lib/memory";
import { GameBoardCard, GameFooter, GameProps, HintPanel, StatusLine } from "./GameParts";

const PICTURES = [
  { name: "Apple", icon: Apple }, { name: "Bird", icon: Bird }, { name: "Flower", icon: Flower2 }, { name: "Sun", icon: Sun },
  { name: "Moon", icon: Moon }, { name: "Star", icon: Star }, { name: "Heart", icon: Heart }, { name: "Leaf", icon: Leaf },
  { name: "Fish", icon: Fish }, { name: "Cat", icon: Cat }, { name: "Dog", icon: Dog }, { name: "Cloud", icon: Cloud },
  { name: "Umbrella", icon: Umbrella }, { name: "Key", icon: Key }, { name: "Bell", icon: Bell }, { name: "Gift", icon: Gift },
  { name: "Anchor", icon: Anchor }, { name: "Music note", icon: Music },
];

export default function MemoryGame({ level, onComplete, report, levelControls }: GameProps) {
  const { pairs, cols } = memoryLevel(level);
  const deck = useMemo(() => buildDeck(level, PICTURES.length), [level]);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [peek, setPeek] = useState(false);
  const [glow, setGlow] = useState<number | null>(null);
  const [status, setStatus] = useState("Turn over two cards and look for a pair.");
  const helped = useRef(false);
  const seen = useRef(new Set<number>());
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  const turn = (i: number) => {
    if (peek || flipped.length === 2 || flipped.includes(i) || matched.includes(deck[i])) return;
    const now = [...flipped, i];
    report("move");
    setFlipped(now);
    if (glow === i) setGlow(null);
    if (now.length === 2) later(() => now.forEach((c) => seen.current.add(c)), 0);
    if (now.length < 2) return setStatus(`${PICTURES[deck[i]].name}. Now find its partner.`);
    if (deck[now[0]] === deck[now[1]]) {
      const done = [...matched, deck[i]];
      setMatched(done);
      setFlipped([]);
      setGlow(null);
      setStatus("A pair! Well spotted.");
      if (done.length === pairs) later(() => onComplete(helped.current), 900);
    } else {
      if (isSeenMismatch(seen.current, now[0], now[1])) report("mistake");
      setGlow(null);
      setStatus("Not a pair this time. Take a good look, then tap “Try again”.");
    }
  };

  const help = () => {
    if (flipped.length === 2) return;
    helped.current = true;
    if (glow === null) report("hint");
    const open = deck.map((_, i) => i).filter((i) => !matched.includes(deck[i]) && !flipped.includes(i));
    if (!open.length) return;
    const wanted = flipped.length === 1 ? open.find((i) => deck[i] === deck[flipped[0]]) : open[0];
    setGlow(wanted ?? open[0]);
  };

  const showMe = () => {
    setGlow(null);
    setFlipped([]);
    setPeek(true);
    deck.forEach((_, c) => seen.current.add(c));
    setStatus("Here they all are for a moment…");
    later(() => {
      setPeek(false);
      setStatus("Now see how many you remember.");
    }, 2500);
  };

  return (
    <>
      <GameFooter onHelp={help} levelControls={levelControls} />
      <GameBoardCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-lg text-muted-foreground">Turn over two cards to find a matching pair.</p>
          <p className="font-bold text-leaf">
            {matched.length} of {pairs} pairs
          </p>
        </div>
        <div
          role="group"
          aria-label="Memory cards"
          className="mx-auto mt-6 grid gap-2 sm:gap-3"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: cols * 150 }}
        >
          {deck.map((picture, i) => {
            const isMatched = matched.includes(picture);
            const up = isMatched || peek || flipped.includes(i);
            const P = PICTURES[picture];
            return (
              <button
                key={i}
                type="button"
                onClick={() => turn(i)}
                aria-label={`Card ${i + 1}, ${up ? P.name : "face down"}`}
                className={cn(
                  "flex aspect-[5/4] items-center justify-center rounded-2xl border transition-colors",
                  up ? "border-leaf/30 bg-card text-foreground" : "border-hero-line bg-reasoning text-secondary hover:bg-hero-line",
                  isMatched && "bg-memory text-leaf",
                  glow === i && "animate-soft-glow",
                )}
              >
                {up ? <P.icon className="animate-gentle-pop h-9 w-9 sm:h-11 sm:w-11" aria-hidden /> : <Brain className="h-6 w-6 opacity-70" aria-hidden />}
              </button>
            );
          })}
        </div>
        {flipped.length === 2 && (
          <div className="mt-5 flex justify-center">
            <button type="button" className="btn-blue" onClick={() => { setFlipped([]); setStatus("Have another go."); }}>Try again</button>
          </div>
        )}
        {glow !== null && (
          <HintPanel
            text={flipped.length === 1 ? "The glowing card is the partner you're looking for." : "Try the glowing card first, then look for its partner."}
            onShowMe={showMe}
          />
        )}
        <StatusLine>{status}</StatusLine>
      </GameBoardCard>
    </>
  );
}
