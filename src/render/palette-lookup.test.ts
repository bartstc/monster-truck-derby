import { describe, expect, it } from "vitest";

import asphaltDay from "@/data/palettes/asphalt-day.json";
import dirtDay from "@/data/palettes/dirt-day.json";
import neonNight from "@/data/palettes/neon-night.json";

import { createPaletteLookup, LOOKUP_SIZE } from "./palette-lookup";

interface Palette {
  name: string;
  ramps: Record<string, string[]>;
  environment: Record<string, string[]>;
}

/** The two lookups of each palette. The arenas also have the environment colors. */
const files: Palette[] = [neonNight, dirtDay, asphaltDay];
const palettes = files.flatMap(({ name, ramps, environment }) => {
  const main = Object.values(ramps).flat();
  const all = [...Object.values(environment).flat(), ...main];
  return [
    { name: `${name}, trucks`, colors: [...new Set(main)] },
    { name: `${name}, arena`, colors: [...new Set(all)] },
  ];
});
const toHex = (bytes: Uint8Array): string =>
  `#${[...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;

describe.each(palettes)("createPaletteLookup: $name", ({ colors }) => {
  const lookup = createPaletteLookup(colors);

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
