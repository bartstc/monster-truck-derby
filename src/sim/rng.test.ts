import { describe, expect, it } from "vitest";

import { nextRandom } from "./rng";

const sequence = (seed: number, length: number) => {
  const state = { seed };
  return Array.from({ length }, () => nextRandom(state));
};

describe("nextRandom", () => {
  it("gives the same sequence for the same seed", () => {
    expect(sequence(123, 100)).toEqual(sequence(123, 100));
  });

  it("gives a different sequence for a different seed", () => {
    expect(sequence(123, 10)).not.toEqual(sequence(124, 10));
  });

  it("stays in the range [0, 1)", () => {
    for (const value of sequence(7, 1000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
