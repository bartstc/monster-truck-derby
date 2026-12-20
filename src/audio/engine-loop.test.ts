import { describe, expect, it } from "vitest";

import { nextRandom } from "@/sim/rng";

import { createEngineLoop } from "./engine-loop";

const TUNING = {
  weakBankLoudness: 0.5,
  loudnessJitter: 0.2,
  timeJitterShare: 0.04,
  attackShare: 0.05,
  decayShare: 0.3,
  ringCycles: 3,
  ringShare: 0,
};

describe("createEngineLoop", () => {
  it("has no click where the loop starts again", () => {
    const rng = { seed: 1 };
    const { pulses } = createEngineLoop(48_000, TUNING, () => nextRandom(rng));

    const largest = (values: Float32Array) =>
      values.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    const seam = Math.abs(pulses[0] - pulses[pulses.length - 1]);
    const steps = pulses.slice(1).map((value, i) => value - pulses[i]);

    expect(largest(pulses)).toBeCloseTo(1);
    expect(seam).toBeLessThanOrEqual(largest(steps));
  });
});
