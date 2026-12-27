import { Link } from "react-router-dom";
import { useProgress } from "@/hooks/use-progress";
import { GAMES } from "@/lib/games";
import { cn } from "@/lib/utils";

export default function Games() {
  const { levels } = useProgress();
  return (
    <>
      <h1 className="text-3xl tracking-tighter sm:text-4xl">Choose your game</h1>
      <div className="mt-4 grid h-[clamp(16rem,calc(100svh-19rem),32rem)] grid-cols-2 grid-rows-2 gap-3 sm:gap-5 md:h-[clamp(16rem,calc(100svh-25rem),32rem)]">
        {GAMES.map((game) => {
          const Icon = game.icon;
          return (
            <Link key={game.id} to={`/play/${game.id}`} className={cn("flex min-h-0 flex-col items-center justify-center gap-2 rounded-3xl border p-3 text-center transition-colors hover:brightness-95 sm:gap-3", game.tint)}>
              <Icon className={cn("h-9 w-9 shrink-0 sm:h-12 sm:w-12", game.ink)} aria-hidden />
              <span className="text-xl font-bold leading-tight sm:text-2xl">{game.name}</span>
              <span className="text-sm font-bold text-muted-foreground sm:text-lg">Level {levels[game.id]}</span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
