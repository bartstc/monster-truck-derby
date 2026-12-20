## Determinism Test

_Subject: the determinism contract · Files: `src/sim/determinism.test.ts`, `e2e/determinism.spec.ts`_

Proves that the same seed and the same commands give the same match. The contract is in `docs/game/multiplayer.md`.
There are three proofs:

1. **Golden hash**: 600 ticks with scripted commands, then the MD5 of `world.takeSnapshot()` is equal to the stored value.
2. **Browsers**: the same hash in Chromium and in Firefox, through Playwright.
3. **Replay and restore**: a recorded match, or a match that continues from a serialized state, has the same end hash.

### Constraints

- Exact equality only. Never a tolerance.
- The scripted commands use the full set of mechanics: drive, boost, jump, drift, collisions, a pickup, bots.
- The golden hash is one constant in one file, with the Rapier version next to it.
- **A different hash is a finding, not a value to update.** First find the cause. Update the hash only when the change
  of the sim was intended: a new Rapier version, new tuning, a new system. Say why in the commit message.
- If Node and a browser give a different hash, never update the hash. The sim used an operation that is not deterministic.
- To find the cause, compare the hash for each tick and find the first tick that is different.

### Example

```ts
import { describe, expect, it } from "vitest";

import { GOLDEN_HASH, runScriptedMatch } from "@/test-lib/determinism";

describe("determinism", () => {
  it("gives the golden hash after 600 ticks", () => {
    expect(runScriptedMatch({ seed: 123, ticks: 600 })).toBe(GOLDEN_HASH);
  });

  it("gives the same hash when it continues from a serialized state", () => {
    expect(
      runScriptedMatch({ seed: 123, ticks: 600, restoreAtTick: 300 })
    ).toBe(GOLDEN_HASH);
  });
});
```

### Anti-patterns

❌ An update of the hash "to make CI pass".

❌ Two runs in one process as the only proof. That does not find differences between browsers.

### References

- `rules/sim-test.md` — behaviour with limits
