import { describe, expect, it } from "vitest";

import { loopWeights } from "./loop-weights";

const RPMS = [1000, 2000, 3000];

const weights = (rpm: number): number[] => {
  const out = new Float32Array(RPMS.length);
  loopWeights(rpm, RPMS, out);
  return [...out];
};

describe("loopWeights", () => {
  it("plays the first loop alone below its rpm", () => {
    expect(weights(500)).toEqual([1, 0, 0]);
  });

  it("plays the last loop alone above its rpm", () => {
    expect(weights(9000)).toEqual([0, 0, 1]);
  });

  it("plays one loop alone at its own rpm", () => {
    const [low, mid, high] = weights(2000);
    expect(low).toBeCloseTo(0);
    expect(mid).toBeCloseTo(1);
    expect(high).toBeCloseTo(0);
  });

  it("keeps the power constant during a crossfade", () => {
    for (const rpm of [1100, 1500, 1900, 2250, 2800]) {
      const power = weights(rpm).reduce((sum, w) => sum + w * w, 0);
      expect(power).toBeCloseTo(1);
    }
  });

  it("mixes two loops with the same gain in the middle", () => {
    const [low, mid] = weights(1500);
    expect(low).toBeCloseTo(mid);
  });

  it("gives silence for an empty list", () => {
    const out = new Float32Array(0);
    expect(() => loopWeights(1000, [], out)).not.toThrow();
  });
});
