---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "**/*.spec.ts"
  - "**/*.visual.ts"
  - "**/__screenshots__/**"
  - "src/test-lib/**"
  - "e2e/**"
---

# Testing

## Tools

| Type              | Location                    | Tool                                              |
| ----------------- | --------------------------- | ------------------------------------------------- |
| Unit and sim      | `.test.ts` next to the src  | Vitest, node (project `unit`)                     |
| Hook, component   | `.test.tsx` next to the src | Vitest, jsdom (project `ui`)                      |
| E2E               | `e2e/*.spec.ts`             | Playwright, Chromium and Firefox                  |
| Visual            | `e2e/*.visual.ts`           | Playwright, container (`pnpm test:visual:docker`) |
| Fixtures, helpers | `src/test-lib/`             | Custom                                            |

## AI Boundaries

- Write new test files and business logic without approval.
- Change existing tests when the change is mechanical (renames, API updates, imports, type fixes). Ask first when the change alters the intent: assertions, setup, scenario or expectations.
- Never delete a test unless the dev explicitly asks.
- Never update the golden hash or a visual baseline to make a test pass. Find the cause and ask.
- Analyze test failures to help find the cause.

## Test Priorities

- Give priority to game rules: damage, crush, elimination, winner, bots, determinism. Test them in the sim, without a browser.
- Each test checks a different behavior. Do not write many variations that go through the same code path.
- Do not write redundant cases, for example `undefined` when the types prevent it.
- Do not test feel and look. The dev judges them.

## Where the rules are

- How to write each type of test: the `test-building-blocks` skill. Read the rule file of the block before you write a test.
- Why (tiers, mocks, design-smell signals): `docs/tests/README.md`
- Visual regression (which screens, determinism, baselines): `docs/tests/visual-testing.md`. Never take a screenshot of a match as a test.
- E2E (which paths, real time, flakiness): `docs/tests/e2e-testing.md`. How to write an E2E test: the `e2e-testing` skill.
