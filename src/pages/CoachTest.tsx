import { useRef, useState } from "react";
import { getGame } from "@/lib/games";
import { COACH_TEST_CASES, CoachTestResult, runCoachTest } from "@/lib/coach-test";

export default function CoachTest() {
  const [running, setRunning] = useState(false);
  const busy = useRef(false);
  const [results, setResults] = useState<CoachTestResult[]>([]);

  const run = async () => {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    setResults([]);
    let version: string | undefined;
    try {
      for (const test of COACH_TEST_CASES) {
        const result = await runCoachTest(test, version);
        if (result.promptVersion !== "Not returned") version = result.promptVersion;
        setResults((previous) => [...previous, result]);
      }
    } finally {
      busy.current = false;
      setRunning(false);
    }
  };

  return (
    <>
      <p className="eyebrow text-secondary">Coach checks</p>
      <h1 className="mt-4 text-4xl tracking-tighter sm:text-5xl">Coach test</h1>
      <p className="mt-3 text-lg text-muted-foreground">Ten fixed cases using the same checks and fallback as My coach. Run tests makes seven real coach calls; missing data and the two mocked cases do not call AI. Real calls use AI credits.</p>
      <p className="mt-2 text-muted-foreground">Pass means the suggested game and level match the expected ones, and the live reply passed the coach checks, or an intentionally invalid reply was rejected with a safe fallback. It does not grade the quality of the advice. Mock cases show the prompt version returned during this run; if none was returned, it is marked unavailable.</p>
      <button className="btn-blue mt-5" disabled={running} onClick={run}>{running ? "Running tests…" : "Run tests"}</button>
      <p role="status" className="mt-3">{running ? `${results.length} of ${COACH_TEST_CASES.length} cases finished` : results.length ? `${results.filter((r) => r.passed).length} passed · ${results.filter((r) => !r.passed).length} failed` : "No tests run yet."}</p>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {COACH_TEST_CASES.map((test) => {
          const result = results.find((r) => r.name === test.name);
          return (
            <section key={test.name} aria-label={test.name} className="card-soft min-w-0 p-6">
              <h2 className="text-2xl">{test.name}</h2>
              <p className="mt-2 font-bold text-secondary">{test.mode === "live" ? "Real coach call" : test.mode === "mock" ? "Mocked reply · no AI call" : "Missing data · no AI call"}</p>
              <h3 className="mt-4 text-lg">Input</h3>
              <pre className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-muted p-3 text-sm">{JSON.stringify(test.input, null, 2)}</pre>
              <p className="mt-4">Expected: {getGame(test.expected.game)?.name}, Level {test.expected.level}</p>
              {result ? (
                <>
                  <p className="mt-4 text-xl font-bold">{result.passed ? "PASS" : "FAIL"}</p>
                  <p className="mt-2">Suggested: {getGame(result.output.game)?.name}, Level {result.output.level} ({result.matchesExpected ? "matches expected" : "differs from expected"})</p>
                  <p className="mt-2">Fallback used: {result.fallbackUsed ? "Yes" : "No"}</p>
                  <p>Prompt version: {result.promptVersion}</p>
                  <p className="mt-2 text-muted-foreground">{result.detail}</p>
                  <h3 className="mt-4 text-lg">Raw reply</h3>
                  <pre className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-muted p-3 text-sm">{JSON.stringify(result.raw, null, 2)}</pre>
                  <h3 className="mt-4 text-lg">Output</h3>
                  <pre className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-muted p-3 text-sm">{JSON.stringify(result.output, null, 2)}</pre>
                </>
              ) : <p className="mt-4 text-muted-foreground">Not run yet.</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}