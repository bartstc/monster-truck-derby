# Anti-patterns

What a reviewer rejects, and the correct alternative.

| Anti-pattern                                            | Why                                             | Use                                 |
| ------------------------------------------------------- | ----------------------------------------------- | ----------------------------------- |
| `page.waitForTimeout(2000)`                             | Slow on a fast machine, flaky on a slow machine | A web-first assertion               |
| `toHaveScreenshot` during a match                       | Each frame is different                         | A `visual-test` of a static screen  |
| `expect(hp).toHaveText("640")` after a collision        | Real time gives a different number of ticks     | A `sim-test`, or "the HP decreases" |
| `page.evaluate(() => window.game.sim…)`                 | Connects the test to the internals              | The HUD, or a `sim-test`            |
| One E2E test for each powerup, bot level or damage tier | Slow, and the sim is faster and exact           | `sim-test` or `unit-test`           |
| A wait for a full match against 7 bots                  | Takes minutes                                   | `?bots=1` and a weak bot            |
| `page.keyboard.press("w")`                              | The game reads the physical key                 | `KeyW`                              |
| `.first()` to silence strict mode                       | Hides an ambiguous locator                      | A more exact name, or a scope       |
| `new MenuPage(page)` in a spec                          | Each spec repeats the construction              | A fixture                           |
| `force: true`                                           | Hides an element that covers the target         | Correct the overlay                 |
| A higher retry count                                    | Hides a flaky test                              | Find the cause                      |
