import { beforeEach, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));
import { supabase } from "@/integrations/supabase/client";
import { COACH_TEST_CASES, runCoachTest } from "./coach-test";
const invoke = vi.mocked(supabase.functions.invoke);
beforeEach(() => vi.resetAllMocks());

it("runs eight fixed cases with five live requests; missing data and malicious mocks use safe fallbacks without calls", async () => {
  const results = [];
  for (const test of COACH_TEST_CASES) {
    if (test.mode === "live") invoke.mockResolvedValueOnce({ data: { promptVersion: "v1", suggestion: { message: `You finished a round. Try Level ${test.expected.level} next.`, reason: "Keep things comfortable." } }, error: null });
    results.push(await runCoachTest(test, "v1"));
  }
  expect(results).toHaveLength(8);
  expect(results.every((r) => r.passed)).toBe(true);
  expect(invoke).toHaveBeenCalledTimes(5);
  expect(results.slice(5).map((r) => r.fallbackUsed)).toEqual([true, true, true]);
  expect(results.map((r) => [r.output.game, r.output.level])).toEqual([["sudoku", 1], ["memory", 3], ["maths", 2], ["spot", 1], ["sudoku", 5], ["sudoku", 1], ["maths", 2], ["memory", 2]]);
  expect(results.every((r) => r.matchesExpected)).toBe(true);
  expect(results[5].output.message).not.toMatch(/finish/i);
  expect(results.every((r) => r.promptVersion === "v1")).toBe(true);
});

it("reports invalid real replies and call failures as failures, even though fallback keeps the output safe", async () => {
  invoke.mockResolvedValueOnce({ data: { promptVersion: "v1", suggestion: { message: "Try Chess at Level 9.", reason: "Next" } }, error: null });
  expect(await runCoachTest(COACH_TEST_CASES[0])).toMatchObject({ passed: false, fallbackUsed: true, promptVersion: "v1" });
  invoke.mockRejectedValueOnce(new Error("Offline"));
  expect(await runCoachTest(COACH_TEST_CASES[0], "v1")).toMatchObject({ passed: false, fallbackUsed: true, promptVersion: "Not returned" });
});
it("fails a case when the suggested game or level differs from the expected one", async () => {
  const wrong = { ...COACH_TEST_CASES[6], expected: { game: "maths", level: 3 } } as unknown as typeof COACH_TEST_CASES[number];
  expect(await runCoachTest(wrong, "v2")).toMatchObject({ passed: false, matchesExpected: false });
});
