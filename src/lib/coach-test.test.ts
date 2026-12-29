import { beforeEach, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));
import { supabase } from "@/integrations/supabase/client";
import { COACH_TEST_CASES, runCoachTest } from "./coach-test";
const invoke = vi.mocked(supabase.functions.invoke);
beforeEach(() => vi.resetAllMocks());

it("runs eight fixed cases with five live requests; missing data and malicious mocks use safe fallbacks without calls", async () => {
  const results = [];
  for (const test of COACH_TEST_CASES) {
    if (test.mode === "live") invoke.mockResolvedValueOnce({ data: { promptVersion: "v1", suggestion: { message: "You finished a round. Try another at this level.", game: test.input.game, level: test.input.level, reason: "Keep things comfortable." } }, error: null });
    results.push(await runCoachTest(test, "v1"));
  }
  expect(results).toHaveLength(8);
  expect(results.every((r) => r.passed)).toBe(true);
  expect(invoke).toHaveBeenCalledTimes(5);
  expect(results.slice(5).map((r) => r.fallbackUsed)).toEqual([true, true, true]);
  expect(results[3].output.level).toBe(1);
  expect(results[4].output.level).toBe(5);
  expect(results.every((r) => r.promptVersion === "v1")).toBe(true);
});

it("reports invalid real replies and call failures as failures, even though fallback keeps the output safe", async () => {
  invoke.mockResolvedValueOnce({ data: { promptVersion: "v1", suggestion: { message: "Hello", game: "chess", level: 9, reason: "Next" } }, error: null });
  expect(await runCoachTest(COACH_TEST_CASES[0])).toMatchObject({ passed: false, fallbackUsed: true, promptVersion: "v1" });
  invoke.mockRejectedValueOnce(new Error("Offline"));
  expect(await runCoachTest(COACH_TEST_CASES[0], "v1")).toMatchObject({ passed: false, fallbackUsed: true, promptVersion: "Not returned" });
});