import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));
import { supabase } from "@/integrations/supabase/client";
import { askCoach, buildCoachRequest, checkCoachReply, COACH_REASONS, CoachRequest, hintSentence, pickNext, ruleBasedSuggestion } from "./coach";
import { emptyProgress, recordRound, RoundRecord } from "./progress";

const request = (hints = 0, mistakes = 0, level = 2, saved = level): CoachRequest => ({
  game: "maths", level, recent: [{ completed: true, hints, mistakes }], daysThisWeek: 1,
  next: pickNext("maths", level, saved, { completed: true, hints, mistakes }),
});
const reply = (req: CoachRequest) => ({ message: req.recent.at(-1)?.hints ? `${hintSentence(req.recent.at(-1)!.hints)} Try Quick Maths at Level ${req.next.level} next.` : `You finished that round. Try Quick Maths at Level ${req.next.level} next.`, reason: COACH_REASONS[req.next.reasonCode] });
const round = (): RoundRecord => ({ id: crypto.randomUUID(), game: "maths", level: 1, startedAt: "2026-12-30T01:00:00Z", endedAt: "2026-12-30T01:05:00Z", outcome: "completed", mistakes: 0, hints: 0, durationSeconds: 300 });

describe("rules choose the level and its real reason", () => {
  it("keeps a perfect first round at its saved level because two good rounds are needed", () => {
    const first = recordRound(emptyProgress(), round());
    expect(first.change).toBeNull();
    expect(buildCoachRequest(first.progress, "maths", 1, "2026-12-30").next).toEqual({ game: "maths", level: 1, reasonCode: "needs_more_good_rounds" });
    const second = recordRound(first.progress, round());
    expect(second.change).toBe("up");
    expect(buildCoachRequest(second.progress, "maths", 1, "2026-12-30").next).toEqual({ game: "maths", level: 2, reasonCode: "moved_up" });
  });
  it("records one hint without mistakes as used hints, not a perfect round", () => {
    expect(request(1).next).toEqual({ game: "maths", level: 2, reasonCode: "used_hints" });
  });
  it("uses the existing hard thresholds and minimum level, without a double decrease", () => {
    for (const req of [request(3, 0, 3), request(0, 4, 3), request(4, 8, 3, 2)]) expect(req.next).toEqual({ game: "maths", level: 2, reasonCode: "moved_down" });
    expect(request(4, 6, 1).next).toEqual({ game: "maths", level: 1, reasonCode: "used_hints" });
    expect(request(0, 2).next.reasonCode).toBe("made_mistakes");
    expect(request(0, 1).next.reasonCode).toBe("needs_more_good_rounds");
    expect(request(0, 0, 5).next.reasonCode).toBe("top_level");
    expect(pickNext("sudoku", 1, 1).reasonCode).toBe("no_data");
    expect(pickNext("maths", 1, 1, { completed: false, hints: 0, mistakes: 0 }).reasonCode).toBe("unfinished");
  });
});

describe("coach words and fixed fallbacks", () => {
  it("accepts only the real simple reason and exact hint count", () => {
    for (const hints of [0, 1, 2, 3, 12]) {
      const req = request(hints);
      expect(checkCoachReply(reply(req), req)).toMatchObject({ fromAI: true, reason: COACH_REASONS[req.next.reasonCode] });
      expect(checkCoachReply({ ...reply(req), reason: "Your perfect round is why this level stays the same." }, req)).toBeNull();
      if (hints) {
        expect(checkCoachReply({ ...reply(req), message: "You finished without hints." }, req)).toBeNull();
        expect(checkCoachReply({ ...reply(req), message: `${hintSentence(hints + 1)} Try Level ${req.next.level}.` }, req)).toBeNull();
        expect(checkCoachReply({ ...reply(req), message: `${hintSentence(hints)} You used no hints.` }, req)).toBeNull();
      }
    }
    expect(checkCoachReply({ ...reply(request()), message: hintSentence(1) }, request())).toBeNull();
  });
  it("keeps the length, medical, game and level checks", () => {
    const req = request();
    for (const message of ["Try Chess at Level 9.", "Try Sudoku.", "Try Quick Maths at Level 4.", "This prevents dementia.", "a".repeat(220)]) expect(checkCoachReply({ ...reply(req), message }, req)).toBeNull();
    expect(checkCoachReply({ ...reply(req), message: "a".repeat(219) }, req)).not.toBeNull();
    expect(checkCoachReply({ ...reply(req), reason: "It prevents memory loss." }, req)).toBeNull();
    expect(checkCoachReply(null, req)).toBeNull();
    expect(checkCoachReply({ message: "Hello" }, req)).toBeNull();
    for (const level of [0, 6, 2.5, 4]) expect(checkCoachReply(reply(req), { ...req, next: { ...req.next, level } })).toBeNull();
  });
  it("uses fixed safe words for every reason, including no-data without finishing claims", () => {
    for (const req of [request(), request(1), request(0, 2), request(4), request(0, 0, 2, 3), request(0, 0, 5)]) {
      const fallback = ruleBasedSuggestion(req);
      expect(fallback.reason).toBe(COACH_REASONS[req.next.reasonCode]);
      expect(checkCoachReply(fallback, req)).not.toBeNull();
      expect(fallback.fromAI).toBe(false);
    }
    const none: CoachRequest = { game: "sudoku", level: 1, recent: [], daysThisWeek: 0, next: pickNext("sudoku", 1, 1) };
    expect(ruleBasedSuggestion(none).message).not.toMatch(/finish|round|well done|lovely work/i);
    expect(checkCoachReply(ruleBasedSuggestion(none), none)).not.toBeNull();
  });
  it("falls back for wrong hints, wrong reasons and failed calls, sending only controlled facts", async () => {
    const req = request(1);
    const invoke = vi.mocked(supabase.functions.invoke);
    invoke.mockRejectedValueOnce(new Error("offline"));
    expect(await askCoach(req)).toEqual(ruleBasedSuggestion(req));
    invoke.mockResolvedValueOnce({ data: { suggestion: { ...reply(req), reason: "A perfect round keeps you here." } }, error: null });
    expect(await askCoach(req)).toEqual(ruleBasedSuggestion(req));
    invoke.mockResolvedValueOnce({ data: { suggestion: { ...reply(req), message: hintSentence(2) } }, error: null });
    expect(await askCoach(req)).toEqual(ruleBasedSuggestion(req));
    invoke.mockResolvedValueOnce({ data: { suggestion: reply(req) }, error: null });
    expect(await askCoach(req)).toMatchObject({ fromAI: true });
    expect(invoke).toHaveBeenLastCalledWith("coach", { body: { ...req, reasonSentence: COACH_REASONS.used_hints } });
  });
});
