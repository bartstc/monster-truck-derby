import { describe, expect, it } from "vitest";

import { detCos, detSin } from "./det";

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
