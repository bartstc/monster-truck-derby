import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { type LightSource, pickNearest } from "./light-budget";

const source = (x: number, intensity = 1): LightSource => ({
  position: new Vector3(x, 0, 0),
  intensity,
});
const focus = new Vector3();

describe("pickNearest", () => {
  it("selects the nearest sources, the nearest first", () => {
    const [far, near, middle, farthest] = [9, 1, -5, 20].map((x) => source(x));
    const out: (LightSource | null)[] = [null, null];

    pickNearest([far, near, middle, farthest], focus, out);

    expect(out).toEqual([near, middle]);
  });

  it("ignores dark sources and clears old results", () => {
    const lit = source(8);
    const out: (LightSource | null)[] = [source(1), source(2)];

    pickNearest([source(1, 0), lit], focus, out);

    expect(out).toEqual([lit, null]);
  });
});
