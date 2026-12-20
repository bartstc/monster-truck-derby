---
title: Sim System
category: Simulation
layer: sim/
composedWith: sim-event, data-file, value-object
---

## Sim System

A function that changes the sim state for one tick: vehicle forces, damage, pickups, timers. `Sim.step` calls the systems in a fixed order. The same initial state and the same commands always give the same result, in each browser and in Node.

### Constraints

- A system gets all that it needs through its parameters: the state, the commands, the tuning data. It has no module state.
- Time is `DT` and the tick number. Randomness is `nextRandom(state.rng)`. Trigonometry is `sim/math/det.ts`. Lint rejects the alternatives.
- Iterate entities in ascending `EntityId` order. The order in which contacts or commands arrive must not change the result.
- Add and remove bodies, colliders and entities only at a tick boundary, in a deterministic order. Do not add or remove them in a Rapier callback.
- Systems change the state in place. Do not allocate vectors, arrays or closures for each tick: use scratch objects at module level that the function fills before it reads them.
- Do not read a scratch object from a previous call. That is hidden state, and a replay does not restore it.
- A system has no knowledge of the render, audio or UI layers. It tells them about a moment with a `sim-event`.
- Numbers that you can tune come from a `data-file`.
- The order of the systems in `Sim.step` is part of the behavior. If you change it, the golden hash changes.

### Example

```ts
// src/sim/combat/burn.ts
import { DT } from "@/sim/constants";

import { type SimEvent, type TruckState } from "../types";

interface BurnTuning {
  /** Share of the maximum HP below which a truck burns. */
  threshold: number;
  damagePerSecond: number;
}

/** `trucks` is in ascending `EntityId` order. */
export const burnTrucks = (
  trucks: readonly TruckState[],
  tuning: BurnTuning,
  events: SimEvent[]
): void => {
  for (const truck of trucks) {
    if (truck.hp <= 0 || truck.hp > truck.maxHp * tuning.threshold) continue;

    truck.hp = Math.max(0, truck.hp - tuning.damagePerSecond * DT);
    if (truck.hp === 0) events.push({ t: "eliminated", e: truck.id });
  }
};
```
