## Sim Test

_Subject: the real `Sim`, without a browser · File: co-located `<source>.test.ts`_

Starts a sim from a seed, runs it for N ticks with scripted or bot commands, and asserts the result. The proof for
driving, jumps, crushes, bots and match rules.

### Constraints

- Use the real `Sim` and the real Rapier. Initialize Rapier one time in `beforeAll`.
- Drive the sim only through `step(commands)`. Do not move a body or write HP after the start. If a scenario needs a
  special start position, use the spawn options of the sim.
- Give time in ticks through a helper (`seconds(10)`), not as a literal number of ticks.
- Assert a limit that has a reason: "hits a static target within 10 s". Tuning must not break the test when the
  behaviour is still correct.
- A claim about bots or balance needs more than one seed. Use a fixed list of seeds, and report the seed that failed.
- A rate ("a winner in 95% of seeds") is one test that counts, not one test for each seed.
- Stop the loop when the condition is true. Do not always run the maximum number of ticks.
- Use the arena that the claim is about. For one mechanic, use a flat test arena.
- Free the Rapier world after the test (`sim.dispose()`), because WASM memory has no garbage collection.

### Example

```ts
import { describe, expect, it } from "vitest";

import { runUntil, seconds } from "@/test-lib/run-sim";
import { createDuel } from "@/test-lib/scenarios";

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

describe("bot", () => {
  it.each(SEEDS)("hits a static target within 10 s (seed %i)", (seed) => {
    const sim = createDuel({ seed, bot: "normal", target: "static" });

    const hit = runUntil(sim, seconds(10), (event) => event.t === "hit");

    expect(hit).toBeDefined();
    sim.dispose();
  });
});
```

### Anti-patterns

❌ A mock of Rapier or of the vehicle controller.

❌ `expect(truck.pos.x).toBe(12.3841)` — this test breaks on each tuning change. Only the golden hash is exact.

❌ A larger tolerance to make a failed seed pass. The seed found a defect: report it.

❌ `setTimeout` or a frame loop in the test. The sim has no real time.

### References

- `rules/determinism-test.md` — exact equality
- `rules/unit-test.md` — one function
