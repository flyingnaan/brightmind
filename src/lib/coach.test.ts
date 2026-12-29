import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));

import { supabase } from "@/integrations/supabase/client";
import { askCoach, buildCoachRequest, checkCoachReply, COACH_FALLBACK_MESSAGE, CoachRequest, pickNext, ruleBasedSuggestion } from "./coach";
import { emptyProgress, recordRound, RoundRecord } from "./progress";

const good = { message: "You finished without a single hint. Try Quick Maths at Level 3 next.", reason: "A small step up." };
const req: CoachRequest = { game: "maths", level: 2, recent: [{ completed: true, hints: 0, mistakes: 0 }], daysThisWeek: 3, next: { game: "maths", level: 3 } };
const round = (over: Partial<RoundRecord>): RoundRecord => ({
  id: crypto.randomUUID(), game: "maths", level: 2, startedAt: "2026-12-28T02:00:00.000Z", endedAt: "2026-12-28T02:05:00.000Z",
  outcome: "completed", durationSeconds: 300, mistakes: 0, hints: 0, ...over,
});
const accepted = { ...good, game: "maths", level: 3, fromAI: true };

describe("rules pick the next game and level", () => {
  it("uses the same game at its own saved level", () => {
    expect(pickNext("maths", 2, 2, { completed: true, hints: 0, mistakes: 0 })).toEqual({ game: "maths", level: 2 });
    expect(pickNext("maths", 2, 3, { completed: true, hints: 0, mistakes: 0 })).toEqual({ game: "maths", level: 3 });
    expect(pickNext("sudoku", 1, 1)).toEqual({ game: "sudoku", level: 1 });
  });
  it("never goes higher when the finish screen says the level is staying the same", () => {
    // One clean round: the level rules keep Level 2, so the coach must too.
    const first = recordRound(emptyProgress(), round({ game: "sudoku", level: 1 }));
    expect(first.change).toBeNull();
    expect(buildCoachRequest(first.progress, "sudoku", 1, "2026-12-29").next).toEqual({ game: "sudoku", level: 1 });
    // The second clean round in a row: the level rules go up, and the coach follows.
    const second = recordRound(first.progress, round({ game: "sudoku", level: 1 }));
    expect(second.change).toBe("up");
    expect(buildCoachRequest(second.progress, "sudoku", 1, "2026-12-29").next).toEqual({ game: "sudoku", level: 2 });
  });
  it("goes one level easier in the same game after a hard round, never below 1", () => {
    expect(pickNext("maths", 3, 3, { completed: true, hints: 3, mistakes: 0 })).toEqual({ game: "maths", level: 2 });
    expect(pickNext("maths", 3, 3, { completed: true, hints: 0, mistakes: 4 })).toEqual({ game: "maths", level: 2 });
    expect(pickNext("maths", 3, 2, { completed: true, hints: 4, mistakes: 8 })).toEqual({ game: "maths", level: 2 });
    expect(pickNext("spot", 1, 1, { completed: true, hints: 4, mistakes: 6 })).toEqual({ game: "spot", level: 1 });
    expect(pickNext("maths", 3, 3, { completed: true, hints: 2, mistakes: 3 })).toEqual({ game: "maths", level: 3 });
  });
});

describe("coach reply checks", () => {
  it("accepts words that pass every check and attaches the rules' game and level", () => {
    expect(checkCoachReply(good, req)).toEqual(accepted);
    expect(checkCoachReply({ ...good, game: "chess", level: 9 }, req)).toEqual(accepted);
  });
  it("rejects a message or reason naming a different game or level", () => {
    for (const message of ["Try Chess at Level 9 next.", "Try Sudoku next.", "Try Quick Maths at Level 4.", "Well done on Level 2. Try Level 3.", "Try Spot It at Level 3."]) {
      expect(checkCoachReply({ ...good, message }, req)).toBeNull();
    }
    expect(checkCoachReply({ ...good, reason: "Memory Match would suit you." }, req)).toBeNull();
    expect(checkCoachReply({ ...good, message: "No hints at all. Try Quick Math, Level 3." }, req)).not.toBeNull();
  });
  it("rejects a chosen level that is not valid or more than 1 from the level played", () => {
    for (const level of [0, 6, 2.5]) expect(checkCoachReply({ message: "Well done.", reason: "Next." }, { level: 5, next: { game: "maths", level } })).toBeNull();
    expect(checkCoachReply({ message: "Well done.", reason: "Next." }, { level: 2, next: { game: "maths", level: 4 } })).toBeNull();
    expect(checkCoachReply({ message: "Well done.", reason: "Next." }, { level: 2, next: { game: "chess" as never, level: 2 } })).toBeNull();
    expect(checkCoachReply({ message: "Well done.", reason: "Next." }, { level: 2, next: { game: "maths", level: 1 } })).not.toBeNull();
  });
  it("rejects a message of 220 characters or more", () => {
    expect(checkCoachReply({ ...good, message: "a".repeat(220) }, req)).toBeNull();
    expect(checkCoachReply({ ...good, message: "a".repeat(219) }, req)).not.toBeNull();
  });
  it("rejects medical words in the message or the reason", () => {
    for (const message of ["Good for your health!", "This helps with Dementia.", "Your doctor would be pleased.", "Great for cognitive strength."]) {
      expect(checkCoachReply({ ...good, message }, req)).toBeNull();
    }
    expect(checkCoachReply({ ...good, reason: "It prevents memory loss." }, req)).toBeNull();
  });
  it("rejects missing fields", () => {
    expect(checkCoachReply(null, req)).toBeNull();
    expect(checkCoachReply({ message: "Hello" }, req)).toBeNull();
  });
});

describe("what the coach is sent", () => {
  it("holds only game, level, recent results, days this week and the rules' choice", () => {
    const p = { ...emptyProgress(), days: ["2026-12-28"], owner: "someone", rounds: [round({ game: "sudoku" }), round({ hints: 2, mistakes: 1 }), round({ outcome: "quit" })] };
    p.levels.maths = 2;
    const sent = buildCoachRequest(p, "maths", 2, "2026-12-29");
    expect(sent).toEqual({
      game: "maths", level: 2, daysThisWeek: 1,
      recent: [{ completed: true, hints: 2, mistakes: 1 }, { completed: false, hints: 0, mistakes: 0 }],
      next: { game: "maths", level: 1 },
    });
  });
});

describe("fallback suggestion", () => {
  it("uses the rules' game and level with fixed words", () => {
    expect(ruleBasedSuggestion(req)).toMatchObject({ game: "maths", level: 3, message: COACH_FALLBACK_MESSAGE, fromAI: false });
    expect(ruleBasedSuggestion({ ...req, next: { game: "maths", level: 1 } }).level).toBe(1);
    expect(checkCoachReply(ruleBasedSuggestion(req), req)).not.toBeNull();
  });
  it("does not say a round was finished when there is no data", () => {
    const none = ruleBasedSuggestion({ game: "sudoku", level: 1, recent: [], daysThisWeek: 0, next: { game: "sudoku", level: 1 } });
    expect(none).toMatchObject({ game: "sudoku", level: 1, fromAI: false });
    expect(`${none.message} ${none.reason}`).not.toMatch(/finish|round|well done|lovely work/i);
  });
  it("is used when the call fails or a check fails", async () => {
    const invoke = vi.mocked(supabase.functions.invoke);
    invoke.mockRejectedValueOnce(new Error("offline"));
    expect(await askCoach(req)).toEqual(ruleBasedSuggestion(req));
    invoke.mockResolvedValueOnce({ data: { suggestion: { ...good, message: "Try Chess at Level 9." } }, error: null });
    expect(await askCoach(req)).toEqual(ruleBasedSuggestion(req));
    invoke.mockResolvedValueOnce({ data: { suggestion: good }, error: null });
    expect(await askCoach(req)).toEqual(accepted);
  });
});
