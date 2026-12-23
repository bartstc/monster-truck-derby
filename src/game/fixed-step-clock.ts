import { DT } from "@/sim/constants";

/** Limits the real time of one frame, so a slow frame cannot cause more and more steps. */
const MAX_FRAME = 0.25;

/** Changes real time into fixed sim steps (Glenn Fiedler, "Fix Your Timestep!"). */
export class FixedStepClock {
  private accumulator = 0;
  private last: number | null = null;

  /** Calls `onStep` for each full tick. Returns the interpolation factor in [0, 1). */
  advance(nowMs: number, onStep: () => void): number {
    const now = nowMs / 1000;
    this.accumulator += Math.min(now - (this.last ?? now), MAX_FRAME);
    this.last = now;

    while (this.accumulator >= DT) {
      onStep();
      this.accumulator -= DT;
    }

    return this.accumulator / DT;
  }

  /** Call it in place of `advance` in a pause. The time of the pause then causes no steps. */
  hold(): number {
    this.last = null;
    return this.accumulator / DT;
  }
}
