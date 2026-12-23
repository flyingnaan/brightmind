# Project rules

- Game rules and generators are pure functions in `src/lib` (one module per game) with tests beside them; game screens in `src/components/game` only render and call them. Why: rules stay testable without a browser.
- Player progress lives in one store (`src/lib/progress.ts` + `src/hooks/use-progress.ts`) kept in the browser; no page reads localStorage directly. Why: one place to change if progress moves to accounts.
