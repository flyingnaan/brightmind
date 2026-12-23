import GameTile from "@/components/GameTile";
import { GAMES } from "@/lib/games";

export default function Games() {
  return (
    <>
      <p className="eyebrow text-secondary">A little something for every mind</p>
      <h1 className="mt-4 text-4xl tracking-tighter sm:text-5xl">Choose your kind of challenge</h1>
      <p className="mt-3 text-xl text-muted-foreground">Pick what you enjoy. We’ll meet you at your level.</p>
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        {GAMES.map((g) => (
          <GameTile key={g.id} game={g} detailed />
        ))}
      </div>
      <p className="mt-8 rounded-2xl bg-muted px-6 py-5 text-center text-lg">You don’t need to be good at a game to enjoy it. Just give it a go.</p>
    </>
  );
}
