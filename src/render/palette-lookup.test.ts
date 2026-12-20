import { describe, expect, it } from "vitest";

import neonNight from "@/data/palettes/neon-night.json";

import { createPaletteLookup, LOOKUP_SIZE } from "./palette-lookup";

const colors = Object.values(neonNight.ramps).flat();
const toHex = (bytes: Uint8Array): string =>
  `#${[...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;

describe("createPaletteLookup", () => {
  const lookup = createPaletteLookup(neonNight.ramps);

  it("contains only palette colors", () => {
    const found = new Set<string>();
    for (let i = 0; i < lookup.length; i += 4) {
      found.add(toHex(lookup.subarray(i, i + 3)));
    }

    expect([...found].sort()).toEqual([...colors].sort());
  });

  it.each(colors)("keeps the palette color %s", (hex) => {
    const [red, green, blue] = [1, 3, 5].map((start) =>
      Math.floor(
        (parseInt(hex.slice(start, start + 2), 16) * LOOKUP_SIZE) / 256
      )
    );
    const index = ((blue * LOOKUP_SIZE + green) * LOOKUP_SIZE + red) * 4;

    expect(toHex(lookup.subarray(index, index + 3))).toBe(hex);
  });
});
