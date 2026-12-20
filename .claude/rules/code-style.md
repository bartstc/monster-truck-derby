# Code Style

## File Naming

| Category           | Convention | Example                               |
| ------------------ | ---------- | ------------------------------------- |
| React components   | PascalCase | `MainMenu.tsx`, `Hud.tsx`             |
| Page Objects (E2E) | PascalCase | `MatchPage.ts`                        |
| All other files    | kebab-case | `hud-store.ts`, `fixed-step-clock.ts` |

Test files have the same name as their source: `rng.ts` → `rng.test.ts`.
If possible, the name of a file is the name of its primary export. `MainMenu.tsx` exports the `MainMenu` component. `fixed-step-clock.ts` exports the `FixedStepClock` class. This is also correct for classes: `game.ts`, not `Game.ts`.

## TypeScript

- Use `unknown` instead of `any`. Refactor or use type guards instead of type assertions (`as Type`).
- If possible, solve problems with TypeScript types instead of runtime code.
- Use only named exports.
- Use a class only for an object with a lifetime (`Game`, `Renderer`, `Sim`). Use functions for game rules.

## React

- Divide a complex `useEffect` into smaller effects, each with one purpose.
- Prefer composition with the `children` prop to prop drilling.
- Move business logic to custom hooks or functions. Keep components presentational.

## General

- Prefer immutability and pure functions. Return new objects and arrays instead of changing them. Exception: code that runs each tick or each frame changes objects in place, because allocation causes garbage collection pauses.
- Follow the lint and style configs (`.prettierrc`, `.eslint.config.mjs`). Do not reformat to a different style.
