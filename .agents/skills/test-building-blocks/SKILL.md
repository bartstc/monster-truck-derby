---
name: test-building-blocks
description: Test building block catalog — headless sim tests, the determinism test, unit tests, hook and component tests, visual tests, and test data fixtures. ALWAYS read the relevant rule file before writing or modifying any test or fixture. Use it when writing new tests, filling a coverage gap, reviewing a spec, or deciding which tier a behaviour belongs at. Not for Playwright journey tests (e2e-testing).
---

# Test Building Blocks

Catalog of the test building blocks used in this project. Block names are stable identifiers, so plans and reviews can
refer to them as `` `name` (block-type) ``.

The rationale — tiers, what not to test, design-smell signals — is in
[`docs/tests/README.md`](../../../docs/tests/README.md). When the doc, this file and a rule file disagree, fix whichever is wrong.

## How to use

Read the rule file of each block you are about to write or change. The summaries below are for routing only; the rule
files hold the constraints, examples and anti-patterns.

- **Writing a test**: route with the steps below, read that rule file, read the code under test, write the test.
- **Filling a gap**: name the block and the behaviour, e.g.
  `` `burnTrucks` (unit-test) — missing the truck-already-eliminated case ``.
- **Reviewing**: check each test against its block's rule file and against the mocking boundary below.

Production code that cannot be tested cleanly is a finding about the production code, not a licence to loosen the
test. Say so and name what is missing. When nothing here fits, say so and write the plainest Vitest test that covers
the behaviour; do not force a near match.

## Catalog

| Block              | Subject                                                                                  | Rule                        |
| ------------------ | ---------------------------------------------------------------------------------------- | --------------------------- |
| `unit-test`        | A pure function or a small class: damage, steering, rng, camera snap, integer scale.     | `rules/unit-test.md`        |
| `sim-test`         | The real `Sim` without a browser: scripted or bot commands for N ticks, then the result. | `rules/sim-test.md`         |
| `determinism-test` | The golden hash, and the proof that a replay or a restored state gives the same match.   | `rules/determinism-test.md` |
| `hook-test`        | A hook or a component in `ui/`, in jsdom.                                                | `rules/hook-test.md`        |
| `visual-test`      | A static screen, compared with a committed screenshot.                                   | `rules/visual-test.md`      |
| `fixture`          | Test-data factory in `src/test-lib/fixtures/`.                                           | `rules/fixture.md`          |

### Routing

1. **A pure function?** → `unit-test`, also for pure code in `render/` (snap error, integer scale) and `audio/` (rpm).
2. **A result of more than one tick, of physics, or of more than one system?** → `sim-test`.
3. **"Is it the same on each run or in each browser?"** → `determinism-test`.
4. **A menu, the HUD, a hook?** → `hook-test`.
5. **The look of a static screen?** → `visual-test`. Never a frame of a match.
6. **Does the real page start, draw and react to the keys?** Not here — Playwright E2E (`e2e-testing` skill).
7. **"Does it feel good? Does it look good?"** Not a test. Make a screenshot or a recording, and ask the developer.

**Do not test:** constants, values in `src/data/`, type declarations, shaders, the Three.js or Rapier API, fixtures.

## The mocking boundary

**The sim needs no mock.** Its only inputs are the commands, the data and the seed, so a test gives it real values.

| Control this                                               | Not this                                            |
| ---------------------------------------------------------- | --------------------------------------------------- |
| Randomness: pass a seed                                    | `nextRandom`, `Math.random`                         |
| Time: call `step` N times, or pass `nowMs` to the clock    | `performance.now`, fake timers                      |
| Tuning: pass a small tuning object                         | `vi.mock` of a JSON file                            |
| Zustand: set real state, reset it in `afterEach`           | The store or its selectors                          |
| `Game` in a test of a React component (jsdom has no WebGL) | `WebGLRenderer`, `AudioContext` — test those in E2E |

A Rapier mock proves nothing: the contact, the bounce and the order are what is under test. Rapier runs in Node.

## Conventions

Shared by every block; the rule files only state what is specific to them.

- **Location and name**: co-located with the subject. `rng.ts` → `rng.test.ts`.
- **The extension selects the environment**: `*.test.ts` runs in node (project `unit`), `*.test.tsx` runs in jsdom
  (project `ui`). A sim test is always `*.test.ts`.
- **Imports**: import `describe`, `it`, `expect` and `vi` from `vitest`.
- **Structure**: `describe("<subject>")` → `it("...")` naming the behaviour, not the implementation.
- **One behaviour per test.** A genuine matrix — same rule, several inputs — goes in `it.each`.
- **Floating point**: `toBeCloseTo` for a calculated value. Exact equality only in a `determinism-test`.
- **Limits, not exact results**, for behaviour that tuning can change: "hits the target within 10 s", not "at tick 412".
- **Assertions**: the result that the player can notice — HP, position, events, winner. Not internal fields.
- **No snapshots** (`toMatchSnapshot`) for logic.
- **Duration**: a test file needs less than 5 s. A test with more than 1000 ticks for more than one seed is a slow test:
  give it an explicit timeout and say why.

## Rules

- One rule file per block in `rules/`.
- **The constraints are the rule; the examples only illustrate them.** When an example and a constraint disagree, follow the constraint.
- Block names are stable. Renaming one means updating everything that references it.
