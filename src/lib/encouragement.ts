import { GAMES } from "./games";
import { currentStreak, daysThisWeek, Progress } from "./progress";

/** One plain sentence built only from what the player has really done. Null for someone who has not finished a game yet. */
export function encouragement(p: Progress, today: string): string | null {
  const total = GAMES.reduce((n, g) => n + p.finished[g.id], 0);
  if (total === 0) return null;

  const streak = currentStreak(p.days, today);
  if (streak >= 3) return `You’ve played ${streak} days in a row. That’s a lovely habit.`;

  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  for (const g of GAMES) {
    const recent = p.rounds.filter((r) => r.game === g.id && r.endedAt >= weekAgo);
    if (recent.length && p.levels[g.id] > recent[0].level) return `You moved up to Level ${p.levels[g.id]} in ${g.name} this week.`;
  }

  const week = daysThisWeek(p.days, today);
  if (week >= 3) return `You’ve played on ${week} days this week. Showing up is what counts.`;

  const favourite = [...GAMES].sort((a, b) => p.finished[b.id] - p.finished[a.id])[0];
  if (p.finished[favourite.id] >= 3) return `You’ve finished ${p.finished[favourite.id]} games of ${favourite.name}. It seems to be a favourite.`;

  return `You’ve finished ${total} ${total === 1 ? "game" : "games"} so far. Every one counts.`;
}
