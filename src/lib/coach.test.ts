import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));

import { supabase } from "@/integrations/supabase/client";
import { askCoach, buildCoachRequest, checkCoachReply, COACH_FALLBACK_MESSAGE, CoachRequest, ruleBasedSuggestion } from "./coach";
import { emptyProgress, RoundRecord } from "./progress";

const good = { message: "You finished without a single hint. Try Sudoku next.", game: "sudoku", level: 3, reason: "A small step up." };
const req: CoachRequest = { game: "maths", level: 2, recent: [{ completed: true, hints: 0, mistakes: 0 }], daysThisWeek: 3 };
const round = (over: Partial<RoundRecord>): RoundRecord => ({
  id: crypto.randomUUID(), game: "maths", level: 2, startedAt: "2026-12-28T02:00:00.000Z", endedAt: "2026-12-28T02:05:00.000Z",
  outcome: "completed", durationSeconds: 300, mistakes: 0, hints: 0, ...over,
});

describe("coach reply checks", () => {
  it("accepts a reply that passes every check", () => {
    expect(checkCoachReply(good, 2)).toEqual({ ...good, fromAI: true });
  });
  it("rejects a game that is not one of the four", () => {
    expect(checkCoachReply({ ...good, game: "chess" }, 2)).toBeNull();
  });
  it("rejects a level that is not valid or more than 1 from the current level", () => {
    for (const level of [0, 6, 2.5, "3"]) expect(checkCoachReply({ ...good, level }, 5)).toBeNull();
    expect(checkCoachReply({ ...good, level: 4 }, 2)).toBeNull();
    expect(checkCoachReply({ ...good, level: 1 }, 2)).not.toBeNull();
  });
  it("rejects a message of 220 characters or more", () => {
    expect(checkCoachReply({ ...good, message: "a".repeat(220) }, 2)).toBeNull();
    expect(checkCoachReply({ ...good, message: "a".repeat(219) }, 2)).not.toBeNull();
  });
  it("rejects medical words in the message or the reason", () => {
    for (const message of ["Good for your health!", "This helps with Dementia.", "Your doctor would be pleased.", "Great for cognitive strength."]) {
      expect(checkCoachReply({ ...good, message }, 2)).toBeNull();
    }
    expect(checkCoachReply({ ...good, reason: "It prevents memory loss." }, 2)).toBeNull();
  });
  it("rejects missing fields", () => {
    expect(checkCoachReply(null, 2)).toBeNull();
    expect(checkCoachReply({ message: "Hello" }, 2)).toBeNull();
  });
});

describe("what the coach is sent", () => {
  it("holds only game, level, recent results and days this week", () => {
    const p = { ...emptyProgress(), days: ["2026-12-28"], owner: "someone", rounds: [round({ game: "sudoku" }), round({ hints: 2, mistakes: 1 }), round({ outcome: "quit" })] };
    const sent = buildCoachRequest(p, "maths", 2, "2026-12-29");
    expect(sent).toEqual({
      game: "maths", level: 2, daysThisWeek: 1,
      recent: [{ completed: true, hints: 2, mistakes: 1 }, { completed: false, hints: 0, mistakes: 0 }],
    });
  });
});

describe("fallback suggestion", () => {
  it("goes one up after a clean round, one down after a hard one, else stays", () => {
    expect(ruleBasedSuggestion(req)).toMatchObject({ game: "maths", level: 3, message: COACH_FALLBACK_MESSAGE, fromAI: false });
    expect(ruleBasedSuggestion({ ...req, recent: [{ completed: true, hints: 3, mistakes: 0 }] }).level).toBe(1);
    expect(ruleBasedSuggestion({ ...req, recent: [{ completed: true, hints: 1, mistakes: 2 }] }).level).toBe(2);
    expect(ruleBasedSuggestion({ ...req, level: 5 }).level).toBe(5);
  });
  it("is used when the call fails or a check fails", async () => {
    const invoke = vi.mocked(supabase.functions.invoke);
    invoke.mockRejectedValueOnce(new Error("offline"));
    expect(await askCoach(req)).toEqual(ruleBasedSuggestion(req));
    invoke.mockResolvedValueOnce({ data: { suggestion: { ...good, level: 5 } }, error: null });
    expect(await askCoach(req)).toEqual(ruleBasedSuggestion(req));
    invoke.mockResolvedValueOnce({ data: { suggestion: good }, error: null });
    expect(await askCoach(req)).toEqual({ ...good, fromAI: true });
  });
});
