import { supabase } from "@/integrations/supabase/client";
import { classifyRound } from "./difficulty";
import { GAME_IDS, GameId, MAX_LEVEL } from "./difficulty-config";
import { clampLevel, daysThisWeek, Progress } from "./progress";

/** Everything the coach is told. No names and no free text. */
export interface CoachRequest {
  game: GameId;
  level: number;
  recent: { completed: boolean; hints: number; mistakes: number }[];
  daysThisWeek: number;
  /** The next game and level, chosen by the app's level rules. The AI only puts it into words. */
  next: { game: GameId; level: number; reasonCode: CoachReason };
}

export const COACH_REASONS = {
  no_data: "This is a comfortable place to start.",
  used_hints: "You used hints, so another round at this level gives you room to practise.",
  made_mistakes: "A few answers took another try, so this level gives you room to practise.",
  needs_more_good_rounds: "Moving up takes two good rounds in a row, so there is no need to rush.",
  moved_up: "Two good rounds in a row earned you one step up.",
  moved_down: "That round took extra help or tries, so a gentler level may feel more comfortable.",
  top_level: "You are already at the highest level, so you can enjoy another round here.",
  unfinished: "You can try this level again whenever you feel ready.",
} as const;
export type CoachReason = keyof typeof COACH_REASONS;
const COACH_MESSAGES: Record<CoachReason, string> = {
  no_data: "Here is a gentle idea for your next game.",
  used_hints: "Take your time with another round here.",
  made_mistakes: "A few tries are part of playing; enjoy another round here.",
  needs_more_good_rounds: "Lovely work finishing that round; take your time with another round here.",
  moved_up: "Lovely work; your next round is one step up.",
  moved_down: "A gentler next round may feel more comfortable.",
  top_level: "You can enjoy another round at the highest level.",
  unfinished: "You can give this level another try whenever you feel ready.",
};

/** A fixed acknowledgement makes the count check unambiguous, not a guess about AI wording. */
export function hintSentence(hints: number): string {
  return hints === 1 ? "You used one hint, and that's fine." : `You used ${hints} hints, and that's fine.`;
}

export interface CoachSuggestion {
  message: string;
  game: GameId;
  level: number;
  reason: string;
  /** False when the fixed message and reason are shown instead of the AI's words. */
  fromAI: boolean;
}

export const COACH_MAX_MESSAGE = 220;
export const COACH_FALLBACK_MESSAGE = "Lovely work finishing that round. Here is a gentle idea for your next game.";
/** Used when there are no results at all, so nothing is said about a finished round. */
export const COACH_FALLBACK_NO_DATA = "Here is a gentle idea for your next game.";

/** Words the coach must never use. Matched anywhere in the text, ignoring case. */
export const MEDICAL_WORDS = [
  "health", "medic", "dementia", "alzheimer", "memory loss", "cognit", "diagnos", "disease", "illness",
  "symptom", "therap", "treatment", "doctor", "clinic", "cure", "prevent", "patient", "disorder", "decline",
];

export const hasMedicalWord = (text: string) => {
  const lower = text.toLowerCase();
  return MEDICAL_WORDS.some((w) => lower.includes(w));
};

/** How each of the four games may be named in the coach's words. */
const GAME_NAME_PATTERNS: Record<GameId, RegExp> = {
  sudoku: /sudoku/i,
  memory: /memory match/i,
  maths: /quick maths?/i,
  spot: /spot it/i,
};
/** Games this app does not have. */
export const OTHER_GAME_WORDS = ["chess", "crossword", "wordle", "solitaire", "bingo", "checkers", "draughts", "scrabble", "jigsaw", "word search", "dominoes"];

/** True when the text names a game or a level number other than the one the rules chose. */
export function namesDifferentGameOrLevel(text: string, next: CoachRequest["next"]): boolean {
  const lower = text.toLowerCase();
  if (OTHER_GAME_WORDS.some((w) => lower.includes(w))) return true;
  if (GAME_IDS.some((g) => g !== next.game && GAME_NAME_PATTERNS[g].test(text))) return true;
  for (const m of text.matchAll(/\blevels?\s*#?\s*(\d+)/gi)) if (Number(m[1]) !== next.level) return true;
  return false;
}

/**
 * The rules decide what comes next; the AI never does.
 * The same game at its own saved level, which the level rules have already set after the round.
 * After a hard round (many hints or mistakes) it is one level easier than the level just played, never below 1.
 */
export function pickNext(game: GameId, level: number, savedLevel: number, last?: CoachRequest["recent"][number]): CoachRequest["next"] {
  const hard = !!last && classifyRound(game, level, { outcome: last.completed ? "completed" : "quit", hints: last.hints, mistakes: last.mistakes }) === "hard";
  const nextLevel = hard ? Math.max(1, level - 1) : clampLevel(savedLevel);
  const reasonCode: CoachReason = !last ? "no_data"
    : nextLevel < level ? "moved_down"
    : nextLevel > level ? "moved_up"
    : last.hints > 0 ? "used_hints"
    : !last.completed ? "unfinished"
    : level === MAX_LEVEL ? "top_level"
    : classifyRound(game, level, { outcome: "completed", hints: last.hints, mistakes: last.mistakes }) === "clean" ? "needs_more_good_rounds"
    : "made_mistakes";
  return { game, level: nextLevel, reasonCode };
}

/** The round just played, the game's last few results, days played this week and the rules' choice: nothing else. */
export function buildCoachRequest(p: Progress, game: GameId, level: number, today: string): CoachRequest {
  const recent = p.rounds
    .filter((r) => r.game === game)
    .slice(-5)
    .map((r) => ({ completed: r.outcome === "completed", hints: r.hints, mistakes: r.mistakes }));
  return { game, level, recent, daysThisWeek: daysThisWeek(p.days, today), next: pickNext(game, level, p.levels[game], recent[recent.length - 1]) };
}

/** Returns the AI's words with the rules' game and level only when every check passes; otherwise null. */
export function checkCoachReply(raw: unknown, req: CoachRequest): CoachSuggestion | null {
  if (!raw || typeof raw !== "object") return null;
  const { message, reason } = raw as Record<string, unknown>;
  const { game, level } = req.next;
  if (typeof message !== "string" || typeof reason !== "string") return null;
  const text = message.trim();
  const why = reason.trim();
  if (!text || text.length >= COACH_MAX_MESSAGE || hasMedicalWord(text)) return null;
  if (!why || why.length >= COACH_MAX_MESSAGE || hasMedicalWord(why)) return null;
  if (typeof game !== "string" || !(GAME_IDS as readonly string[]).includes(game)) return null;
  if (typeof level !== "number" || !Number.isInteger(level) || level < 1 || level > MAX_LEVEL) return null;
  if (Math.abs(level - req.level) > 1) return null;
  if (namesDifferentGameOrLevel(text, req.next) || namesDifferentGameOrLevel(why, req.next)) return null;
  // Exact, kind rule sentences prevent plausible but untrue explanations from reaching players.
  if (why !== COACH_REASONS[req.next.reasonCode]) return null;
  const last = req.recent[req.recent.length - 1];
  if (last?.hints) {
    const acknowledgement = hintSentence(last.hints);
    if (!text.startsWith(acknowledgement)) return null;
    // No second hint claim can contradict the required acknowledgement.
    if (/hint|help|perfect|flawless|without|no mistakes|no errors/i.test(text.slice(acknowledgement.length))) return null;
  } else if (/hint|help|perfect|flawless/i.test(text)) return null;
  if (last?.mistakes && /no mistakes|no errors|without mistakes|without errors/i.test(text)) return null;
  return { message: text, game, level, reason: why, fromAI: true };
}

/** Used when the AI call or a check fails: the rules' game and level with fixed words. */
export function ruleBasedSuggestion(req: CoachRequest): CoachSuggestion {
  const last = req.recent[req.recent.length - 1];
  const message = last?.hints ? `${hintSentence(last.hints)} ${COACH_MESSAGES[req.next.reasonCode]}`
    : COACH_MESSAGES[req.next.reasonCode];
  return { message, game: req.next.game, level: req.next.level, fromAI: false, reason: COACH_REASONS[req.next.reasonCode] };
}

/** Asks the AI coach for the words only. Any failure, or a reply that fails a check, gives the fixed message and rule-based suggestion. */
export async function askCoach(req: CoachRequest): Promise<CoachSuggestion> {
  try {
    const { data, error } = await supabase.functions.invoke("coach", { body: { ...req, reasonSentence: COACH_REASONS[req.next.reasonCode] } });
    if (error) throw error;
    return checkCoachReply(data?.suggestion, req) ?? ruleBasedSuggestion(req);
  } catch {
    return ruleBasedSuggestion(req);
  }
}
