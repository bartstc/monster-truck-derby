---
title: Sim Event
category: Simulation
layer: sim/
composedWith: sim-system
---

## Sim Event

A member of the `SimEvent` union in `src/sim/types.ts`. It describes one moment: a hit, a detached part, an elimination. The render layer makes sparks from it, the audio layer makes a sound, and the UI shows a message.

### Constraints

- Use an event for a moment. Use the state for a condition that continues. "The truck burns" is state. "The truck lost its hood" is an event.
- An event is plain data: numbers, booleans, string literals and `Vec3`. No class instances, no Rapier handles, no functions.
- An event contains the facts, not the reaction. Write `impulse: 8200`, not `shake: 3`. The consumer decides the reaction.
- The sim never reads its own events from a previous tick. Consumers never send an event back to the sim.
- The discriminant is `t`. Consumers use `switch (event.t)`, and lint checks that the `switch` is exhaustive.
- One frame can contain more than one tick, or no tick. The game collects the events of all ticks in the frame, and gives each event to each consumer once.

### Example

```ts
// src/sim/types.ts
export type SimEvent =
  | { t: "eliminated"; e: EntityId; by?: EntityId }
  | { t: "pickup"; e: EntityId; kind: PowerupKind };
```

```ts
// src/audio/sfx.ts — a consumer
const playEvent = (event: SimEvent): void => {
  switch (event.t) {
    case "eliminated":
      return playAnnouncer("eliminated");
    case "pickup":
      return playPickup(event.kind);
  }
};
```
