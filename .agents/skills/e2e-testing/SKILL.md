---
name: e2e-testing
description: Use when writing, reviewing or refactoring Playwright E2E tests — journey tests and the page objects and fixtures they use. Not for unit, sim or visual tests (test-building-blocks).
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
---

# E2E Testing

How to write a Playwright E2E test in this repo: the journey test, and the pieces it is built from. This skill is
self-sufficient for writing and reviewing tests. The reasoning behind it (tier ownership, real time, flakiness) is in
[`docs/tests/e2e-testing.md`](../../../docs/tests/e2e-testing.md) — read it only for a case this skill does not
cover. When the doc, this file and a reference disagree, fix whichever is wrong.

## How to use

1. **Choose the tier.** E2E only for what needs a real browser: the page starts without errors, WebGL draws, the keys
   reach the truck, the screens follow each other, the determinism hash is equal across browsers. A game rule, a bot
   or a balance value is a `sim-test` — say so and stop.
2. **Write the journey test.** Read [journey-test.md](references/journey-test.md).
3. **Build the pieces it needs.** Read the reference for each piece you add or change. Read the UI under test for its
   roles and accessible names.

| Piece                  | When                                     | Reference                                                         |
| ---------------------- | ---------------------------------------- | ----------------------------------------------------------------- |
| Journey test           | Every test in a `*.spec.ts`              | [journey-test.md](references/journey-test.md)                     |
| Waiting and assertions | Every step and readiness check           | [waiting-and-assertions.md](references/waiting-and-assertions.md) |
| Page object            | A screen that the test drives            | [page-objects.md](references/page-objects.md)                     |
| Fixture                | Providing a page object or a start state | [fixtures.md](references/fixtures.md)                             |
| Anti-patterns          | Reviewing or refactoring                 | [anti-patterns.md](references/anti-patterns.md)                   |

## Journey principles

1. **One test per critical path**, phases as `test.step`, each step ending with a web-first assertion; the final one
   fails if the path broke.
2. **Fixtures, not `new`.** Specs import `test`/`expect` from `e2e/fixtures.ts` and receive page objects as fixtures.
3. **Arrange through the URL, act through the UI.** Set the seed and the number of bots with URL parameters
   (`?seed=123&bots=1`), then click and press keys as a player does.
4. **Wait for what the player sees.** The HUD and the screens are the readable state of a match. The canvas is not.
5. **No exact results of a match.** A browser runs in real time, so the number of ticks is different in each run.

## Page object principles

1. **Readonly locators, tests own assertions.** No value getters (`isVisible()`, `textContent()`) feeding `expect`.
2. **Readiness checks only.** The one assertion a page object may contain ends a navigation method.
3. **One page object per screen**: menu, match, results.
4. **Private internals.** Helpers and sub-locators tests should not use are `private`.
5. **Keys by physical code** (`KeyW`, `Space`), because the game reads `KeyboardEvent.code`.

## Locator priority

```ts
page.getByRole("button", { name: /start/i }); // 1. preferred
page.getByLabel(/number of bots/i); //            2. form controls
page.getByText(/crush/i); //                      3. non-interactive content
page.locator("canvas"); //                        4. the game canvas only
```

## Never

`waitForTimeout`, `networkidle`, `waitForSelector`, `page.$`, one-shot `expect(await …)` checks, `.first()` to silence
strict mode, a screenshot of a match, a read of the internals of the game through `page.evaluate`. Details and fixes are in
[anti-patterns.md](references/anti-patterns.md).

## Agent rules

- Do not run the suite unless asked. When asked, run `pnpm test:e2e` alone — Playwright starts the app itself. Never
  run the `--ui`, `--headed` or `--debug` variants.
- Report, don't paper over. If a test only passes with a sleep, a retry or `force`, stop and report the cause instead
  of writing it.
- A role or accessible name you cannot select is an accessibility finding in the component — report it.
