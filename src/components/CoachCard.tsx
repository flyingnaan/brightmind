import { useState } from "react";
import { MessageCircleHeart, Play } from "lucide-react";
import { useProgress } from "@/hooks/use-progress";
import { askCoach, buildCoachRequest, CoachSuggestion } from "@/lib/coach";
import { getGame } from "@/lib/games";
import { dateKey, GameId } from "@/lib/progress";

/** The finish screen's coach. The AI is only ever asked when the player taps the button. */
export default function CoachCard({ game, level, onTry }: { game: GameId; level: number; onTry: (s: CoachSuggestion) => void }) {
  const progress = useProgress();
  const [asking, setAsking] = useState(false);
  const [suggestion, setSuggestion] = useState<CoachSuggestion | null>(null);
  const [showWhy, setShowWhy] = useState(false);

  const ask = async () => {
    if (asking) return;
    setAsking(true);
    setSuggestion(await askCoach(buildCoachRequest(progress, game, level, dateKey(new Date()))));
    setAsking(false);
  };

  return (
    <section aria-labelledby="coach-title" className="card-soft mt-6 p-6 text-center sm:p-8">
      <h2 id="coach-title" className="flex items-center justify-center gap-3 text-3xl tracking-tighter">
        <MessageCircleHeart className="h-8 w-8 text-secondary" aria-hidden /> My coach
      </h2>
      {!suggestion ? (
        <>
          <p className="mx-auto mt-3 max-w-lg text-lg text-muted-foreground">Would you like a kind word and an idea for what to play next?</p>
          <button type="button" className="btn-blue mt-5" onClick={ask} disabled={asking}>
            {asking ? "Your coach is thinking…" : "Ask my coach"}
          </button>
        </>
      ) : (
        <div role="status">
          <p className="mx-auto mt-4 max-w-xl text-xl">{suggestion.message}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" className="btn-play" onClick={() => onTry(suggestion)}>
              <Play className="h-6 w-6" aria-hidden /> Try this: {getGame(suggestion.game)?.name}, Level {suggestion.level}
            </button>
            <button type="button" className="btn-soft min-h-[3.75rem]" aria-expanded={showWhy} onClick={() => setShowWhy((v) => !v)}>
              Why this?
            </button>
          </div>
          {showWhy && <p className="mx-auto mt-4 max-w-xl rounded-2xl border border-hero-line bg-hero px-5 py-4 text-lg">{suggestion.reason}</p>}
          <p className="mt-5 text-muted-foreground">{suggestion.fromAI ? "Written by AI. Not medical advice." : "Not medical advice."}</p>
        </div>
      )}
    </section>
  );
}
