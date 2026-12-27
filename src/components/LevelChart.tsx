import { GameInfo } from "@/lib/games";

const W = 320;
const H = 110;
const PAD = { left: 40, right: 12, top: 10, bottom: 10 };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** One game's level after each recent round, as a simple line. */
export default function LevelChart({ game, points }: { game: GameInfo; points: { endedAt: string; level: number }[] }) {
  if (points.length === 0) {
    return (
      <section className="card-soft p-5">
        <h3 className="text-xl">{game.name}</h3>
        <p className="mt-4 text-lg text-muted-foreground">Play a round and your line starts here.</p>
      </section>
    );
  }
  const top = Math.max(3, ...points.map((p) => p.level));
  const levels = Array.from({ length: top }, (_, i) => i + 1);
  const x = (i: number) => (points.length === 1 ? (PAD.left + W - PAD.right) / 2 : PAD.left + (i * (W - PAD.left - PAD.right)) / (points.length - 1));
  const y = (level: number) => PAD.top + ((top - level) * (H - PAD.top - PAD.bottom)) / (top - 1);
  const first = points[0];
  const last = points[points.length - 1];
  const summary = `${game.name}: ${points.length} ${points.length === 1 ? "round" : "rounds"} from ${day(first.endedAt)} to ${day(last.endedAt)}, from Level ${first.level} to Level ${last.level}.`;

  return (
    <section className="card-soft p-5">
      <h3 className="text-xl">{game.name}</h3>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={summary}>
        {levels.map((l) => (
          <g key={l}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(l)} y2={y(l)} className="stroke-border" strokeWidth={1} />
            <text x={0} y={y(l) + 4} className="fill-muted-foreground text-[15px]">Lv {l}</text>
          </g>
        ))}
        <polyline points={points.map((p, i) => `${x(i)},${y(p.level)}`).join(" ")} fill="none" className="stroke-secondary" strokeWidth={3} strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.level)} r={4.5} className="fill-secondary" />
        ))}
      </svg>
      <div className="mt-1 flex justify-between pl-10 text-sm text-muted-foreground" aria-hidden>
        <span>{day(first.endedAt)}</span>
        {points.length > 1 && <span>{day(last.endedAt)}</span>}
      </div>
    </section>
  );
}
