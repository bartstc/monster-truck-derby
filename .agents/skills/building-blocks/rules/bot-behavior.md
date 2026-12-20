---
title: Bot Behavior
category: Simulation
layer: sim/ai/
composedWith: sim-system, data-file
---

## Bot Behavior

A function `(view, memory, rng) → InputCommand`. A bot drives with the same command as a player, so a bot cannot do something that a player cannot do. The design of the bot brain is in `docs/game/bot-ai.md`.

### Constraints

- The only output is the `InputCommand` and the new bot memory. A bot never applies a force, never moves a body and never changes the state of a truck.
- The view is read-only and contains observations from N ticks ago (`reactionDelay`). Do not read the current world state directly.
- Bot memory is plain data that the sim serializes: the bot state, the target id, timers in ticks. No closures and no object references to trucks.
- Randomness is the rng of the sim. A bot that uses another source of randomness breaks the replay.
- Difficulty is data (`src/data/ai.json`), not a branch in the code. Do not write `if (difficulty === "hard")`.
- Write one function for each bot state, and one function that selects the state.

### Example

```ts
// src/sim/ai/charge.ts
import { clamp, signedAngle } from "../math/vec";
import { type InputCommand } from "../types";

import { type BotKnobs, type BotView } from "./types";

const MAX_LEAD_SECONDS = 1.2;
const MIN_LEAD_SPEED = 8;

/** Aims at the position where the target will be. Fills `out`. */
export const charge = (
  view: BotView,
  knobs: BotKnobs,
  out: InputCommand
): void => {
  const { me, target } = view;
  const lead =
    Math.min(
      view.targetDistance / Math.max(me.speed, MIN_LEAD_SPEED),
      MAX_LEAD_SECONDS
    ) * knobs.leadPrediction;
  const aimX = target.pos.x + target.vel.x * lead - me.pos.x;
  const aimZ = target.pos.z + target.vel.z * lead - me.pos.z;

  out.throttle = 1;
  out.steer = clamp(
    signedAngle(me.forward, aimX, aimZ) * knobs.steerGain,
    -1,
    1
  );
};
```
