import { ArrowRight, CalendarCheck, Flame, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import HabitCalendar from "@/components/HabitCalendar";
import LevelChart from "@/components/LevelChart";
import { useProgress } from "@/hooks/use-progress";
import { GAMES } from "@/lib/games";
import { currentStreak, dateKey, levelTimeline, longestStreak, progressStore } from "@/lib/progress";
import { cn } from "@/lib/utils";

export default function Progress() {
  const p = useProgress();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const deletion = useMutation({
    mutationFn: async () => progressStore.reset(),
    onSuccess: () => setConfirmOpen(false),
  });
  const streak = currentStreak(p.days, dateKey(new Date()));
  const longest = longestStreak(p.days);
  const total = GAMES.reduce((n, g) => n + p.finished[g.id], 0);
  const stats = [
    { icon: CalendarCheck, value: p.days.length, label: p.days.length === 1 ? "day played" : "days played", note: "A little time well spent." },
    { icon: Flame, value: streak, label: streak === 1 ? "day in a row" : "days in a row", note: longest > streak ? `Your longest run is ${longest}.` : "A day off is just a day off." },
    { icon: Trophy, value: total, label: total === 1 ? "game finished" : "games finished", note: "Every one counts." },
  ];

  return (
    <>
      <p className="eyebrow text-secondary">Every little step counts</p>
      <h1 className="mt-4 text-4xl tracking-tighter sm:text-5xl">Your progress, at your pace</h1>
      <p className="mt-3 text-xl text-muted-foreground">This isn’t a race. It’s a little celebration of showing up.</p>

      {total === 0 && (
        <section className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-hero-line bg-hero p-7">
          <div className="max-w-xl">
            <h2 className="text-2xl">Your first little step starts here</h2>
            <p className="mt-2 text-lg text-muted-foreground">Finish a game and we’ll save your day played and skill level. There’s no need to do it all—one game is a lovely start.</p>
          </div>
          <Link to="/games" className="btn-play">
            Choose a game <ArrowRight className="h-6 w-6" aria-hidden />
          </Link>
        </section>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_21rem]">
        <div>
          <div className="grid gap-4 sm:grid-cols-3">
            {stats.map(({ icon: Icon, value, label, note }) => (
              <section key={label} className="card-soft p-6">
                <Icon className="h-7 w-7 text-secondary" aria-hidden />
                <strong className="mt-3 block text-5xl tracking-tighter">{value}</strong>
                <h2 className="text-lg">{label}</h2>
                <p className="mt-1 text-muted-foreground">{note}</p>
              </section>
            ))}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {GAMES.map((g) => {
              const Icon = g.icon;
              const n = p.finished[g.id];
              const recorded = g.id === "memory" ? p.rounds.filter((r) => r.game === "memory").length : 0;
              return (
                <Link key={g.id} to={`/play/${g.id}`} className={cn("block rounded-3xl border p-6 transition-transform hover:-translate-y-1", g.tint)}>
                  <div className="flex items-center gap-4">
                    <span className={cn("flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card", g.ink)}>
                      <Icon className="h-6 w-6" aria-hidden />
                    </span>
                    <div>
                      <h2 className="text-xl">{g.skill}</h2>
                      <p className="text-muted-foreground">{g.name}</p>
                    </div>
                  </div>
                  <strong className="mt-4 block text-2xl">Level {p.levels[g.id]}</strong>
                  <p className="text-muted-foreground">
                    {n === 0 ? recorded > 0 ? `${recorded} ${recorded === 1 ? "round" : "rounds"} recorded` : "Ready to begin" : `${n} ${n === 1 ? "game" : "games"} finished · best level ${p.best[g.id]}`}
                  </p>
                </Link>
              );
            })}
          </div>
          <section aria-labelledby="levels-over-time" className="mt-8">
            <h2 id="levels-over-time" className="text-3xl">Your levels over time</h2>
            <p className="mt-1 text-lg text-muted-foreground">The level of each of your recent rounds, oldest on the left.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {GAMES.map((g) => (
                <LevelChart key={g.id} game={g} points={levelTimeline(p.rounds, g.id)} />
              ))}
            </div>
          </section>
          <p className="mt-5 text-muted-foreground">Your progress stays in this browser, on this device.</p>
        </div>
        <HabitCalendar />
      </div>
      <section className="card-soft mt-8 p-6">
        <h2 className="text-2xl">Your data</h2>
        <p className="mt-2 text-lg text-muted-foreground">Delete all progress saved in this browser, including your levels, streaks and round history. This cannot be undone.</p>
        <p className="mt-2 text-muted-foreground">This app does not save your progress to an account. This button cannot remove AI service request logs.</p>
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogTrigger asChild>
            <button className="btn-soft mt-4" onClick={() => deletion.reset()}>Delete my data</button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="text-2xl">Delete all your saved progress?</AlertDialogTitle>
              <AlertDialogDescription className="text-lg">Your days played, games finished, levels, streaks and round history in this browser will be cleared. This cannot be undone. AI service request logs cannot be removed here.</AlertDialogDescription>
            </AlertDialogHeader>
            {deletion.isError && <p role="alert">Your data could not be cleared. Please allow browser storage and try again.</p>}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deletion.isPending} className="text-lg">Cancel</AlertDialogCancel>
              <button className="btn-play" disabled={deletion.isPending} onClick={() => deletion.mutate()}>{deletion.isPending ? "Deleting…" : "Yes, delete my data"}</button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        {deletion.isSuccess && <p role="status" className="mt-4">Your saved progress has been deleted from this browser.</p>}
      </section>
    </>
  );
}
