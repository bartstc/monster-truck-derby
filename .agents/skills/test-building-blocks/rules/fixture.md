## Fixture

_Subject: test data · File: `src/test-lib/fixtures/<type>-fixture.ts`_

Deterministic factory for a type that more than one test needs: a truck, a command, a palette, an arena.

### Constraints

- Typed with the real type.
- The default is the realistic usual case. Each test overrides only the field it is about.
- One file per type. The filename mirrors the type: `truck-fixture.ts` exports `TruckFixture`.
- Defaults are deterministic: no `Math.random()`, no `Date.now()`.
- Export **factory methods, not objects**. The sim changes its state in place, so a shared object leaks from one test
  into the next. Each call returns new nested objects.
- The caller gives unique ids when ids matter.
- A fixture for one test stays in that test file. Move it on second use.
- `src/test-lib/` is for tests. Lint does not permit an import from production code.

### Example

```ts
// src/test-lib/fixtures/truck-fixture.ts
import { type TruckState } from "@/sim/types";

const createPermutation = (extend: Partial<TruckState> = {}): TruckState => ({
  id: 1,
  hp: 1000,
  maxHp: 1000,
  pos: { x: 0, y: 1, z: 0 },
  vel: { x: 0, y: 0, z: 0 },
  ...extend,
});

export const TruckFixture = { createPermutation };
```

```ts
// Consumer — the test shows only what it is about
const truck = TruckFixture.createPermutation({ hp: 40 });
```

### References

- `rules/unit-test.md`, `rules/sim-test.md` — consumers
