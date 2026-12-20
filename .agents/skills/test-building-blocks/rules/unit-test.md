## Unit Test

_Subject: a pure function or a small class · File: co-located `<source>.test.ts`_

Vitest test for a unit with no physics world: damage, steering, rng, math, camera snap, engine rpm. Call it, assert the
result, mock nothing. For more than one tick or more than one system, use `rules/sim-test.md`.

### Constraints

- One `describe` per unit, named after the exported symbol under test.
- **Mock nothing.** If a function needs a mock, it is not pure — pass the dependency as a parameter.
- Pass the tuning as a parameter. Do not import `src/data/*.json`: a change of balance must not break a unit test.
- A table of damage or steering cases goes in `it.each`, with a name that says why the case exists.
- Test the limits: zero, the threshold, one side of the threshold, the maximum.
- For a function that fills an `out` object, also assert that a second call has no influence from the first call.

### Example

```ts
import { describe, expect, it } from "vitest";

import { TruckFixture } from "@/test-lib/fixtures/truck-fixture";

import { burnTrucks } from "./burn";

const TUNING = { threshold: 0.1, damagePerSecond: 60 };

describe("burnTrucks", () => {
  it("does damage below the threshold", () => {
    const truck = TruckFixture.createPermutation({ maxHp: 1000, hp: 100 });

    burnTrucks([truck], TUNING, []);

    expect(truck.hp).toBeCloseTo(99);
  });

  it("reports the elimination one time", () => {
    const truck = TruckFixture.createPermutation({ maxHp: 1000, hp: 0.5 });
    const events: SimEvent[] = [];

    burnTrucks([truck], TUNING, events);
    burnTrucks([truck], TUNING, events);

    expect(events).toEqual([{ t: "eliminated", e: truck.id }]);
  });
});
```

### Anti-patterns

❌ `vi.mock` of a pure helper the subject calls — the test now checks the wiring, not the result.

❌ A copy of the formula in the test. Write the expected number, and say in the test name where it comes from.

❌ Testing a re-export, a constant, or a type declaration.

❌ One `it` per input of the same rule — use `it.each`.

### References

- `rules/sim-test.md` — for behaviour across ticks
- `rules/fixture.md` — test data
