---
paths:
  - "src/sim/**"
---

# Simulation Rules

The same seed and the same commands must give the same match on each machine and in each browser. The reasons are in `docs/game/multiplayer.md`.

## Input and time

- `sim.step(commands)` is the only entry point that changes the sim. Count time in ticks or in `DT`.
- No DOM, no timers, no `Date`, no `performance`. The sim must run in Node.

## Math and randomness

- Use `src/sim/math/det.ts` for `sin`, `cos`, `atan2`, `pow` and similar functions. If a function does not exist there, add it with a test.
- Permitted: `+ - * /`, `Math.sqrt`, `abs`, `min`, `max`, `floor`, `ceil`, `round`, `trunc`, `sign`, `imul`.
- Randomness comes only from `nextRandom(state.rng)`. A visual effect does not use this generator, because it would change the match.

## Order

- Iterate entities in ascending `EntityId`. Sort the commands before you apply them.
- Add and remove bodies, colliders and entities only at a tick boundary, in a fixed order.
- Do not rely on the order of a `Map` or `Set` that gets its entries from outside the sim.

## State

- All state that has an influence on the match is in the serialized state: HP, timers, bot memory, the generator. No module-level `let`.
- A system changes the state in place and allocates no objects. This is an exception to the immutability rule in `code-style.md`.
- A system tells other layers about a result with a `SimEvent`, never with a callback.
- Tuning comes from `src/data/`. Pass it as a parameter.

## Physics

- Calculate damage from the velocities before the step, not from the contact forces.
- `setIndexForwardAxis` of the vehicle controller is a setter with an odd name. Write `vehicle.setIndexForwardAxis = 2`.
