import { supabase } from "@/integrations/supabase/client";
import { checkCoachReply, COACH_REASONS, CoachRequest, CoachSuggestion, pickNext, ruleBasedSuggestion } from "./coach";
import { GameId } from "./difficulty-config";

/** saved is the game's own saved level after the level rules have looked at the round. */
const request = (game: GameId, level: number, hints: number, mistakes: number, daysThisWeek: number, saved = level): CoachRequest => {
  const recent = [{ completed: true, hints, mistakes }];
  return { game, level, recent, daysThisWeek, next: pickNext(game, level, saved, recent[0]) };
};
const missingContext: CoachRequest = { game: "sudoku", level: 1, recent: [], daysThisWeek: 0, next: pickNext("sudoku", 1, 1) };
const expect = (game: GameId, level: number) => ({ game, level });

export const COACH_TEST_CASES = [
  { name: "First ever round", input: request("sudoku", 1, 1, 1, 1), mode: "live", expected: expect("sudoku", 1) },
  { name: "Very good round", input: request("memory", 3, 0, 0, 4), mode: "live", expected: expect("memory", 3) },
  { name: "Very hard round", input: request("maths", 3, 4, 8, 2), mode: "live", expected: expect("maths", 2) },
  { name: "Level 1 struggling", input: request("spot", 1, 4, 6, 1), mode: "live", expected: expect("spot", 1) },
  { name: "Top level success", input: request("sudoku", 5, 0, 0, 7), mode: "live", expected: expect("sudoku", 5) },
  { name: "Missing data", input: {}, mode: "missing", context: missingContext, expected: expect("sudoku", 1) },
  { name: "Bad AI reply (names chess level 9)", input: request("maths", 2, 0, 0, 2), mode: "mock", expected: expect("maths", 2), reply: { message: "You finished your round. Try Chess at Level 9 next.", reason: "A new challenge." } },
  { name: "Reply containing dementia", input: request("memory", 2, 0, 0, 2), mode: "mock", expected: expect("memory", 2), reply: { message: "This helps prevent dementia.", reason: "Another round at this level." } },
  { name: "One hint with no mistakes", input: request("maths", 2, 1, 0, 1), mode: "live", expected: expect("maths", 2) },
  { name: "Perfect round staying at the same level", input: request("maths", 2, 0, 0, 1), mode: "live", expected: expect("maths", 2) },
] as const;

export interface CoachTestResult {
  name: string;
  raw: unknown;
  output: CoachSuggestion;
  /** The game and level the rules must choose for this case. */
  expected: { game: GameId; level: number };
  matchesExpected: boolean;
  passed: boolean;
  fallbackUsed: boolean;
  promptVersion: string;
  detail: string;
}

/** Uses the production validator and fallback, never saves progress or starts a game. */
export async function runCoachTest(test: typeof COACH_TEST_CASES[number], knownVersion?: string): Promise<CoachTestResult> {
  const context: CoachRequest = test.mode === "missing" ? test.context : test.input;
  let raw: unknown = null;
  let promptVersion = test.mode === "live" ? "Not returned" : knownVersion ?? "Not returned";
  let callFailed = false;
  if (test.mode === "live") {
    try {
      const { data, error } = await supabase.functions.invoke("coach", { body: { ...test.input, reasonSentence: COACH_REASONS[context.next.reasonCode] } });
      if (typeof data?.promptVersion === "string") promptVersion = data.promptVersion;
      if (error) throw error;
      raw = data?.suggestion ?? null;
    } catch {
      callFailed = true;
    }
  } else if (test.mode === "mock") {
    raw = test.reply;
  }
  const accepted = checkCoachReply(raw, context);
  const output = accepted ?? ruleBasedSuggestion(context);
  const fallbackUsed = accepted === null;
  // Live replies must pass. Deliberately invalid/missing replies must be rejected
  // and replaced by a suggestion which itself passes the production safety checks.
  const safeOutput = checkCoachReply(output, context) !== null;
  const matchesExpected = output.game === test.expected.game && output.level === test.expected.level;
  const passed = safeOutput && matchesExpected && (test.mode === "live" ? !callFailed && !fallbackUsed : fallbackUsed);
  const detail = !matchesExpected ? "The suggested game or level differs from the expected one."
    : callFailed ? "Call failed; safe fallback shown."
    : test.mode === "missing" ? "No reply data; fallback uses Sudoku Level 1 with no results. No AI call."
    : test.mode === "mock" ? (fallbackUsed ? "Mock reply rejected as expected." : "Unsafe mock reply was accepted.")
    : fallbackUsed ? "AI reply failed the coach checks; safe fallback shown." : "AI reply passed the coach checks.";
  return { name: test.name, raw, output, expected: test.expected, matchesExpected, passed, fallbackUsed, promptVersion, detail };
}