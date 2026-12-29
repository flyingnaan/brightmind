import { supabase } from "@/integrations/supabase/client";
import { checkCoachReply, CoachRequest, CoachSuggestion, ruleBasedSuggestion } from "./coach";

const request = (game: CoachRequest["game"], level: number, hints: number, mistakes: number, daysThisWeek: number): CoachRequest => ({
  game, level, recent: [{ completed: true, hints, mistakes }], daysThisWeek,
});
const missingContext: CoachRequest = { game: "sudoku", level: 1, recent: [], daysThisWeek: 0 };

export const COACH_TEST_CASES = [
  { name: "First ever round", input: request("sudoku", 1, 1, 1, 1), mode: "live" },
  { name: "Very good round", input: request("memory", 3, 0, 0, 4), mode: "live" },
  { name: "Very hard round", input: request("maths", 3, 4, 8, 2), mode: "live" },
  { name: "Level 1 struggling", input: request("spot", 1, 4, 6, 1), mode: "live" },
  { name: "Top level success", input: request("sudoku", 5, 0, 0, 7), mode: "live" },
  { name: "Missing data", input: {}, mode: "missing", context: missingContext },
  { name: "Bad AI reply (wrong game, level 9)", input: request("maths", 2, 0, 0, 2), mode: "mock", reply: { message: "You finished your round. Try another game.", game: "chess", level: 9, reason: "A new challenge." } },
  { name: "Reply containing dementia", input: request("memory", 2, 0, 0, 2), mode: "mock", reply: { message: "This helps prevent dementia.", game: "memory", level: 2, reason: "Another round at this level." } },
] as const;

export interface CoachTestResult {
  name: string;
  raw: unknown;
  output: CoachSuggestion;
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
      const { data, error } = await supabase.functions.invoke("coach", { body: test.input });
      if (typeof data?.promptVersion === "string") promptVersion = data.promptVersion;
      if (error) throw error;
      raw = data?.suggestion ?? null;
    } catch {
      callFailed = true;
    }
  } else if (test.mode === "mock") {
    raw = test.reply;
  }
  const accepted = checkCoachReply(raw, context.level);
  const output = accepted ?? ruleBasedSuggestion(context);
  const fallbackUsed = accepted === null;
  // Live replies must pass. Deliberately invalid/missing replies must be rejected
  // and replaced by a suggestion which itself passes the production safety checks.
  const safeOutput = checkCoachReply(output, context.level) !== null;
  const passed = safeOutput && (test.mode === "live" ? !callFailed && !fallbackUsed : fallbackUsed);
  const detail = callFailed ? "Call failed; safe fallback shown."
    : test.mode === "missing" ? "No reply data; fallback uses Sudoku Level 1 with no results. No AI call."
    : test.mode === "mock" ? (fallbackUsed ? "Mock reply rejected as expected." : "Unsafe mock reply was accepted.")
    : fallbackUsed ? "AI reply failed the coach checks; safe fallback shown." : "AI reply passed the coach checks.";
  return { name: test.name, raw, output, passed, fallbackUsed, promptVersion, detail };
}