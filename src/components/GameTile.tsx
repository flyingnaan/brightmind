import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { GameInfo } from "@/lib/games";
import { useProgress } from "@/hooks/use-progress";

export default function GameTile({ game, detailed }: { game: GameInfo; detailed?: boolean }) {
  const { levels } = useProgress();
  const Icon = game.icon;
  return (
    <Link to={`/play/${game.id}`} className={cn("group block rounded-3xl border p-6 transition-transform hover:-translate-y-1", game.tint)}>
      <div className="flex items-center justify-between">
        <span className={cn("flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-card", game.ink)}>
          <Icon className="h-7 w-7" aria-hidden />
        </span>
        {game.isNew ? (
          <span className="rounded-lg bg-card px-2.5 py-1 text-sm font-bold text-plum">New</span>
        ) : (
          <ArrowRight className={cn("h-6 w-6 transition-transform group-hover:translate-x-1", game.ink)} aria-hidden />
        )}
      </div>
      <h3 className="mt-5 text-2xl">{game.name}</h3>
      <p className={cn("mt-1 text-lg", game.ink)}>{game.skill}</p>
      {detailed && <p className="mt-3 text-muted-foreground">{game.tagline}</p>}
      <p className="mt-3 text-sm font-bold text-muted-foreground">Level {levels[game.id]}</p>
    </Link>
  );
}
