import { ArrowRight, Brain, Calculator, Coffee, Copy, Hash, Play, Sparkles, Sprout, Sun, SunMedium } from "lucide-react";
import { Link } from "react-router-dom";
import GameTile from "@/components/GameTile";
import HabitCalendar from "@/components/HabitCalendar";
import { useProgress } from "@/hooks/use-progress";
import { GAMES, todaysPick } from "@/lib/games";
import { currentStreak, dateKey } from "@/lib/progress";

const PROMISES = [
  { icon: Sprout, title: "Start small, feel good", text: "Find a level that feels right for you." },
  { icon: Coffee, title: "Take your time", text: "There’s no clock to race against." },
  { icon: Sparkles, title: "A helping hand", text: "A gentle hint is always here." },
];

export default function Index() {
  const progress = useProgress();
  const now = new Date();
  const pick = todaysPick(now);
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning!" : hour < 18 ? "Good afternoon!" : "Good evening!";
  const playedToday = progress.days.includes(dateKey(now));
  const streak = currentStreak(progress.days, dateKey(now));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="eyebrow flex items-center gap-3">
          <SunMedium className="h-6 w-6" aria-hidden /> A fresh day, a little possibility
        </p>
        <p className="text-lg text-muted-foreground">{now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_21rem]">
        <section className="relative overflow-hidden rounded-3xl border border-hero-line bg-hero p-7 sm:p-9">
          <div className="relative z-10 max-w-md xl:max-w-[24.5rem]">
            <p className="eyebrow text-secondary">Your daily moment for you</p>
            <h1 className="mt-5 text-5xl leading-[1.08] tracking-tighter sm:text-6xl">
              A little play.
              <br />A{" "}
              <span className="relative inline-block">
                <span className="relative z-10">brighter</span>
                <span className="absolute inset-x-0 bottom-1 h-2.5 rounded-full bg-accent" aria-hidden />
              </span>{" "}
              day.
            </h1>
            <p className="mt-6 text-xl leading-relaxed text-muted-foreground">
              {greeting} Give your mind a little lift with a game, at your own pace.
            </p>
            <Link to={`/play/${pick.id}`} className="btn-play mt-7">
              <Play className="h-6 w-6 fill-current" aria-hidden /> {playedToday ? "Play Again" : "Play Today"} <ArrowRight className="h-6 w-6" aria-hidden />
            </Link>
            <p className="mt-5 text-muted-foreground">
              {playedToday ? `Today is counted${streak > 1 ? ` — ${streak} days in a row` : ""}. Lovely.` : "No rush. No pressure. Just a little progress."}
            </p>
            <p className="mt-4 flex items-center gap-2 text-muted-foreground">
              <Sparkles className="h-5 w-5 text-secondary" aria-hidden /> Today’s pick: <strong className="text-foreground">{pick.name}</strong> · Level {progress.levels[pick.id]}
            </p>
          </div>

          <div className="pointer-events-none absolute right-8 top-1/2 hidden h-72 w-72 -translate-y-1/2 xl:block" aria-hidden>
            <div className="absolute inset-0 rounded-full border border-hero-line" />
            <div className="absolute inset-9 flex items-center justify-center rounded-full bg-card shadow-[0_8px_0_hsl(var(--hero-line))]">
              <Brain className="h-28 w-28 text-secondary" strokeWidth={1.75} />
            </div>
            <span className="absolute -right-1 -top-1 flex h-14 w-14 items-center justify-center rounded-full bg-accent">
              <Sun className="h-8 w-8" />
            </span>
            <span className="tile absolute left-0 top-12 h-16 w-16 -rotate-6 bg-memory text-leaf shadow-md">
              <Hash className="h-8 w-8" />
            </span>
            <span className="tile absolute -right-3 bottom-16 h-16 w-16 rotate-12 bg-numbers shadow-md">
              <Copy className="h-7 w-7" />
            </span>
            <span className="tile absolute bottom-1 left-12 h-16 w-16 -rotate-12 bg-speed text-plum shadow-md">
              <Calculator className="h-7 w-7" />
            </span>
          </div>
        </section>

        <HabitCalendar />
      </div>

      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-3xl">What would you like to play?</h2>
            <p className="mt-2 text-lg text-muted-foreground">A small challenge. A feel-good finish.</p>
          </div>
          <Link to="/games" className="flex items-center gap-2 text-lg font-bold text-secondary hover:underline">
            See all games <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {GAMES.map((g) => (
            <GameTile key={g.id} game={g} />
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-6 border-t border-border pt-8 md:grid-cols-3">
        {PROMISES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
              <Icon className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <strong className="text-lg">{title}</strong>
              <p className="text-muted-foreground">{text}</p>
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
