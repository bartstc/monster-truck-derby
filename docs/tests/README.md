# Testing Practices

This document gives the reasons for how we write tests. It covers which tier owns what, what to keep real, and which
signals show that the production code must change instead of the test. The `test-building-blocks` skill tells you how to
write each type of test.

Audience: developers and AI agents who write or review tests in this repo.

## 1. Tiers

- **Unit (Vitest, node):** pure functions. Damage, steering, the generator, deterministic math, camera snap, rpm.
- **Sim (Vitest, node):** the real sim with the real physics, for many ticks, without a browser. Driving, crushes, bots,
  match rules. **This is the main tier of this project.**
- **Determinism:** the golden hash, the replay and the restore. In Node, and in two browsers through Playwright.
- **Component (Vitest, jsdom):** menus, the HUD, hooks.
- **E2E (Playwright, Chromium and Firefox):** the page starts, draws and reacts to the keys. Refer to
  [e2e-testing.md](./e2e-testing.md).
- **Visual (Playwright, container):** the appearance of static screens. Refer to [visual-testing.md](./visual-testing.md).

Each behavior has one owner tier. When two tiers can prove a behavior, use the one that is faster. A sim test runs
hundreds of ticks in the time that a browser needs to start.

## 2. Principles

**The sim needs no mocks.** Its inputs are commands, data and a seed. If a sim test needs a mock, the sim has a hidden
dependency, and that is the defect.

**Keep the physics real.** The contact, the bounce and the order are what we test. Rapier runs in Node.

**Control the inputs, not the functions.** Give a seed, not a mock of the generator. Call `step` N times, do not use fake
timers. Give a small tuning object, not a mock of a JSON file.

**Assert limits, not exact results.** Tuning changes often. "The bot hits the target within 10 s" survives a change. "The
truck is at x = 12.384" does not. Only the golden hash is exact, and its purpose is to find each change.

**Use more than one seed for a claim about bots or balance.** One seed is an example, not a proof.

**One behavior for each test.** The name says what the player gets, not how the code does it.

## 3. The Golden Hash

The hash changes when the sim changes. That is correct after a tuning change, and a defect in all other cases.

1. First find out why the hash changed.
2. If the change of the sim was intended, ask the dev for approval and update the hash in the same commit.
3. If Node and a browser give different hashes, never update it. The sim is not deterministic.

## 4. What We Do Not Test

- Feel and look. The dev judges them from a build, a screenshot or a recording.
- Constants, tuning values and type declarations.
- Shaders, Three.js and Rapier themselves.
- A frame of a match against a screenshot.

## 5. Design-Smell Signals

| Signal                                              | Probable cause                                        | Fix                                            |
| --------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------- |
| A sim test needs a mock                             | The sim reads something that is not an input          | Make it a command, data or a part of the state |
| A sim test needs jsdom                              | DOM code in the sim                                   | Move it to `input/`, `render/` or `ui/`        |
| A test fails for one seed                           | A real edge case                                      | Fix the sim, do not remove the seed            |
| Each tuning change breaks many tests                | Exact results in tests                                | Assert a limit                                 |
| A component test needs a running game               | The component reads the game and not the store        | Read the HUD store                             |
| A game rule can be tested only in E2E               | The rule is outside `sim/`                            | Move the rule                                  |
| The golden hash changes after a change in `render/` | The renderer writes to the sim, or uses its generator | Remove the write                               |

## 6. Coverage

Coverage finds code without tests. It is not a goal. `sim/` should have high coverage. `render/` and `audio/` have low
coverage, and this is correct.
