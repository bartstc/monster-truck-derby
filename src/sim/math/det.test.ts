import { describe, expect, it } from "vitest";

import { detCos, detPow, detSin } from "./det";

const ANGLES = Array.from({ length: 401 }, (_, i) => (i - 200) * 0.05);

describe("detSin", () => {
  it("agrees with Math.sin from -10 to 10 rad", () => {
    for (const angle of ANGLES) {
      expect(detSin(angle)).toBeCloseTo(Math.sin(angle), 8);
    }
  });
});

describe("detCos", () => {
  it("agrees with Math.cos from -10 to 10 rad", () => {
    for (const angle of ANGLES) {
      expect(detCos(angle)).toBeCloseTo(Math.cos(angle), 8);
    }
  });
});

describe("detPow", () => {
  it.each([0.01, 0.5, 1, 1.3, 2, 7.25, 40, 1000])(
    "agrees with Math.pow for the base %d",
    (base) => {
      for (const exponent of [-1.5, 0, 0.5, 1, 1.3, 3]) {
        const exact = Math.pow(base, exponent);
        expect(detPow(base, exponent) / exact).toBeCloseTo(1, 8);
      }
    }
  );

  it("gives 0 for a base of 0 or less", () => {
    expect(detPow(0, 1.3)).toBe(0);
    expect(detPow(-2, 1.3)).toBe(0);
  });
});
