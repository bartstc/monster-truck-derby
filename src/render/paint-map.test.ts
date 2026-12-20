import { describe, expect, it } from "vitest";

import { composePaintAtlas } from "./paint-map";

const RAMPS = { rust: ["#102030", "#405060"] };
const LEGEND = {
  a: { ramp: "rust", step: 0 },
  b: { ramp: "rust", step: 1 },
  x: { ramp: "rust", step: 2 },
};

describe("composePaintAtlas", () => {
  const atlas = composePaintAtlas(
    { legend: LEGEND, maps: { hood: ["ab"], door: ["b", "a"] } },
    RAMPS
  );
  const texel = (x: number, y: number) => {
    const start = (y * atlas.width + x) * 4;
    return [...atlas.pixels.subarray(start, start + 4)];
  };

  it("starts with a white row, and puts the maps below each other", () => {
    expect([atlas.width, atlas.height]).toEqual([2, 4]);
    expect(texel(0, 0)).toEqual([255, 255, 255, 255]);
    expect(texel(0, 1)).toEqual([0x10, 0x20, 0x30, 255]);
    expect(texel(1, 1)).toEqual([0x40, 0x50, 0x60, 255]);
    expect(texel(0, 3)).toEqual([0x10, 0x20, 0x30, 255]);
  });

  it("gives the area of each map", () => {
    expect(atlas.areas.hood).toEqual({
      left: 0,
      right: 1,
      top: 0.25,
      bottom: 0.5,
    });
    expect(atlas.areas.door).toEqual({
      left: 0,
      right: 0.5,
      top: 0.5,
      bottom: 1,
    });
  });

  it.each([
    ["rows of different lengths", ["ab", "a"]],
    ["a character that is not in the legend", ["a?"]],
    ["a color that is not in the palette", ["ax"]],
  ])("rejects %s", (_name, rows) => {
    expect(() =>
      composePaintAtlas({ legend: LEGEND, maps: { hood: rows } }, RAMPS)
    ).toThrow("hood");
  });
});
