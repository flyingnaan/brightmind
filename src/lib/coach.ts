import { supabase } from "@/integrations/supabase/client";
import { GAME_IDS, GameId, HARD_HINTS, MAX_LEVEL, MISTAKE_LIMITS } from "./difficulty-config";
import { daysThisWeek, Progress } from "./progress";

/** Everything the coach is told. No names and no free text. */
export interface CoachRequest {
  game: GameId;
  level: number;
  recent: { completed: boolean; hints: number; mistakes: number }[];
  daysThisWeek: number;
}

export interface CoachSuggestion {
  message: string;
  game: GameId;
  level: number;
  reason: string;
  /** False when the fixed message and rule-based suggestion are shown instead. */
  fromAI: boolean;
}

export const COACH_MAX_MESSAGE = 220;
export const COACH_FALLBACK_MESSAGE = "Lovely work finishing that round. Here is a gentle idea for your next game.";

/** Words the coach must never use. Matched anywhere in the text, ignoring case. */
export const MEDICAL_WORDS = [
  "health", "medic", "dementia", "alzheimer", "memory loss", "cognit", "diagnos", "disease", "illness",
  "symptom", "therap", "treatment", "doctor", "clinic", "cure", "prevent", "patient", "disorder", "decline",
];

export const hasMedicalWord = (text: string) => {
  const lower = text.toLowerCase();
  return MEDICAL_WORDS.some((w) => lower.includes(w));
};

/** The round just played, the game's last few results and days played this week: nothing else. */
export function buildCoachRequest(p: Progress, game: GameId, level: number, today: string): CoachRequest {
  return {
    game,
    level,
    recent: p.rounds
      .filter((r) => r.game === game)
      .slice(-5)
      .map((r) => ({ completed: r.outcome === "completed", hints: r.hints, mistakes: r.mistakes })),
    daysThisWeek: daysThisWeek(p.days, today),
  };
}

/** Returns the AI's suggestion only when every check passes; otherwise null. */
export function checkCoachReply(raw: unknown, currentLevel: number): CoachSuggestion | null {
  if (!raw || typeof raw !== "object") return null;
  const { message, game, level, reason } = raw as Record<string, unknown>;
  if (typeof message !== "string" || typeof reason !== "string") return null;
  const text = message.trim();
  const why = reason.trim();
  if (!text || text.length >= COACH_MAX_MESSAGE || hasMedicalWord(text)) return null;
  if (!why || why.length >= COACH_MAX_MESSAGE || hasMedicalWord(why)) return null;
  if (typeof game !== "string" || !(GAME_IDS as readonly string[]).includes(game)) return null;
  if (typeof level !== "number" || !Number.isInteger(level) || level < 1 || level > MAX_LEVEL) return null;
  if (Math.abs(level - currentLevel) > 1) return null;
  return { message: text, game: game as GameId, level, reason: why, fromAI: true };
}

/** Used when the AI call or a check fails: the same game, one step up after a clean round, one down after a hard one. */
export function ruleBasedSuggestion(req: CoachRequest): CoachSuggestion {
  const last = req.recent[req.recent.length - 1];
  const limits = MISTAKE_LIMITS[req.game][req.level - 1] ?? MISTAKE_LIMITS[req.game][0];
  const base = { message: COACH_FALLBACK_MESSAGE, game: req.game, fromAI: false };
  if (last && last.completed && last.hints === 0 && last.mistakes <= limits.clean && req.level < MAX_LEVEL) {
    return { ...base, level: req.level + 1, reason: "Your last round went smoothly without hints, so one step up may feel just right." };
  }
  if (last && (last.hints >= HARD_HINTS || last.mistakes >= limits.hard) && req.level > 1) {
    return { ...base, level: req.level - 1, reason: "Your last round took a few hints or tries, so a gentler one may be more enjoyable." };
  }
  return { ...base, level: req.level, reason: "Another round at the same level keeps things comfortable." };
}

/** Asks the AI coach. Any failure, or a reply that fails a check, gives the fixed message and rule-based suggestion. */
export async function askCoach(req: CoachRequest): Promise<CoachSuggestion> {
  try {
    const { data, error } = await supabase.functions.invoke("coach", { body: req });
    if (error) throw error;
    return checkCoachReply(data?.suggestion, req.level) ?? ruleBasedSuggestion(req);
  } catch {
    return ruleBasedSuggestion(req);
  }
}
