# Project rules

- Game rules and generators are pure functions in `src/lib` (one module per game) with tests beside them; game screens in `src/components/game` only render and call them. Why: rules stay testable without a browser.
- Player progress lives in one store (`src/lib/progress.ts` + `src/hooks/use-progress.ts`) kept in the browser; no page reads localStorage directly. Why: one place to change if progress moves to accounts.
- AI is called only from Lovable Cloud functions (`supabase/functions/coach`), which hold the prompt and its single version constant; the app checks every AI reply in `src/lib/coach.ts` (tested) and falls back to rules there. Why: prompts stay off the device and unchecked AI text never reaches players.
