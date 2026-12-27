import { ReactNode } from "react";
import { Eye, Lightbulb } from "lucide-react";

export interface GameProps {
  level: number;
  onComplete: (helped: boolean) => void;
  /** Tells the page what happened, for the round record: any move, a mistake, or a hint asked for. */
  report: (what: "move" | "mistake" | "hint") => void;
  levelControls: ReactNode;
}

export function GameBoardCard({ children }: { children: ReactNode }) {
  return <section className="card-soft p-5 sm:p-8">{children}</section>;
}

export function StatusLine({ children }: { children: ReactNode }) {
  return (
    <p role="status" aria-live="polite" className="mt-6 min-h-[1.75rem] text-center text-lg text-muted-foreground">
      {children}
    </p>
  );
}

export function HintPanel({ text, onShowMe }: { text: string; onShowMe?: () => void }) {
  return (
    <div className="animate-gentle-pop mt-5 flex flex-col items-center gap-3 rounded-2xl border border-accent/60 bg-numbers px-5 py-4 text-center sm:flex-row sm:text-left">
      <Lightbulb className="h-6 w-6 shrink-0" aria-hidden />
      <p className="flex-1 text-lg">{text}</p>
      {onShowMe && (
        <button type="button" className="btn-blue shrink-0" onClick={onShowMe}>
          <Eye className="h-5 w-5" aria-hidden /> Show me
        </button>
      )}
    </div>
  );
}

export function GameFooter({ onHelp, levelControls }: { onHelp: () => void; levelControls: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <button type="button" className="btn-soft" onClick={onHelp}>
        <Lightbulb className="h-5 w-5" aria-hidden /> Help Me
      </button>
      {levelControls}
    </div>
  );
}
