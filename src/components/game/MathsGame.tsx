import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Delete } from "lucide-react";
import { makeRound, questionText, QUESTIONS_PER_ROUND } from "@/lib/maths";
import { GameBoardCard, GameFooter, GameProps, HintPanel, StatusLine } from "./GameParts";

export default function MathsGame({ level, onComplete, report, levelControls }: GameProps) {
  const questions = useMemo(() => makeRound(level), [level]);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState("");
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState(false);
  const [status, setStatus] = useState("Tap the numbers to enter your answer.");
  const helped = useRef(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const q = questions[index];

  const press = (d: string) => {
    if (solved || input.length >= 3) return;
    setInput((value) => value.length >= 3 ? value : value === "0" ? d : value + d);
  };

  const check = () => {
    if (solved || input === "") return;
    report("move");
    if (Number(input) !== q.answer) {
      report("mistake");
      setInput("");
      return setStatus(`Not quite — ${input} isn't it. Have another go, no rush.`);
    }
    setSolved(true);
    setHint(false);
    setStatus(`That's right! ${questionText(q)} = ${q.answer}`);
    timer.current = window.setTimeout(() => {
      if (index + 1 === QUESTIONS_PER_ROUND) return onComplete(helped.current);
      setIndex(index + 1);
      setInput("");
      setSolved(false);
      setStatus("Here's the next one.");
    }, 1500);
  };

  const help = () => {
    if (solved) return;
    if (!hint) report("hint");
    helped.current = true;
    setHint(true);
  };

  const showMe = () => {
    setInput(String(q.answer));
    setHint(false);
    setStatus(`The answer is ${q.answer}. Tap “Check answer” to carry on.`);
  };

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (event.ctrlKey || event.metaKey || event.altKey || target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        press(event.key);
      } else if (event.key === "Backspace") {
        event.preventDefault();
        if (!solved) setInput((value) => value.slice(0, -1));
      } else if (event.key === "Enter") {
        // Leave Enter on help, navigation and level buttons to their own action.
        const button = target?.closest("button");
        if (button && !button.closest('[aria-label="Answer keypad"]') && !button.textContent?.includes("Check answer")) return;
        event.preventDefault();
        check();
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });

  return (
    <>
      <GameFooter onHelp={help} levelControls={levelControls} />
      <GameBoardCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-lg text-muted-foreground">
            Question {index + 1} of {QUESTIONS_PER_ROUND}
          </p>
          <p className="font-bold">Take your time</p>
        </div>
        <div className="mt-3 flex gap-1.5" aria-hidden>
          {questions.map((_, i) => (
            <span key={i} className={`h-2 flex-1 rounded-full ${i < index || (i === index && solved) ? "bg-leaf" : i === index ? "bg-accent" : "bg-muted"}`} />
          ))}
        </div>

        <p className="mt-8 text-center text-5xl font-bold tracking-tight sm:text-6xl" aria-label={`${questionText(q)} equals ${input || "blank"}`}>
          {questionText(q)} ={" "}
          <span className={`inline-block min-w-[1.6em] rounded-2xl border-2 px-3 ${solved ? "border-leaf bg-memory text-leaf" : "border-hero-line bg-reasoning text-secondary"}`}>
            {input || "?"}
          </span>
        </p>

        <div role="group" aria-label="Answer keypad" className="mx-auto mt-8 grid max-w-xs grid-cols-3 gap-2.5">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button key={d} type="button" onClick={() => press(d)} className="tile h-16 text-2xl font-bold hover:bg-numbers">
              {d}
            </button>
          ))}
          <button type="button" onClick={() => !solved && setInput("")} className="tile h-16 text-base font-bold text-muted-foreground hover:bg-muted">
            Clear
          </button>
          <button type="button" onClick={() => press("0")} className="tile h-16 text-2xl font-bold hover:bg-numbers">
            0
          </button>
          <button type="button" aria-label="Delete last number" onClick={() => !solved && setInput(input.slice(0, -1))} className="tile h-16 text-muted-foreground hover:bg-muted">
            <Delete className="h-6 w-6" aria-hidden />
          </button>
        </div>
        <div className="mt-5 flex justify-center">
          <button type="button" className="btn-blue min-w-[14rem]" disabled={input === "" || solved} onClick={check}>
            <Check className="h-5 w-5" aria-hidden /> Check answer
          </button>
        </div>

        {hint && <HintPanel text={q.hint} onShowMe={showMe} />}
        <StatusLine>{status}</StatusLine>
      </GameBoardCard>
    </>
  );
}
