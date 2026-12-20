import { type InputCommand, type SimState } from "./types";

// AIDEV-TODO: Phase 1 adds the Rapier world and the truck (docs/game/roadmap.md).
export class Sim {
  readonly prev: SimState = { tick: 0 };
  readonly curr: SimState = { tick: 0 };

  /** Advances the sim by one tick of `DT` seconds. Nothing else can change the sim. */
  step(_commands: readonly InputCommand[]): void {
    this.prev.tick = this.curr.tick;
    this.curr.tick += 1;
  }
}
