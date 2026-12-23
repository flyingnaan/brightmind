import { Calculator, Copy, Hash, LucideIcon, Zap } from "lucide-react";
import { GameId } from "./progress";

export interface GameInfo {
  id: GameId;
  name: string;
  skill: string;
  tagline: string;
  icon: LucideIcon;
  tint: string;
  ink: string;
  isNew?: boolean;
}

export const GAMES: GameInfo[] = [
  { id: "sudoku", name: "Sudoku", skill: "Reasoning", tagline: "A little logic. A lovely sense of achievement.", icon: Hash, tint: "bg-reasoning border-hero-line", ink: "text-secondary" },
  { id: "memory", name: "Memory Match", skill: "Memory", tagline: "Find familiar pairs and give your memory a lift.", icon: Copy, tint: "bg-memory border-leaf/20", ink: "text-leaf" },
  { id: "maths", name: "Quick Maths", skill: "Numbers", tagline: "Everyday numbers, at your own pace.", icon: Calculator, tint: "bg-numbers border-accent/50", ink: "text-foreground" },
  { id: "spot", name: "Spot It", skill: "Attention", tagline: "Find the little details. Enjoy the discovery.", icon: Zap, tint: "bg-speed border-plum/20", ink: "text-plum", isNew: true },
];

export const getGame = (id?: string) => GAMES.find((g) => g.id === id);

export function todaysPick(date: Date): GameInfo {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  return GAMES[day % GAMES.length];
}
