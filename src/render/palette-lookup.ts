import { Color, SRGBColorSpace } from "three";

/** Cells on each axis of the lookup texture. */
export const LOOKUP_SIZE = 32;

type Triple = readonly [number, number, number];

const toLinear = (value: number): number =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

/** From sRGB, 0..1, to OKLab. Equal distances in OKLab look approximately equal. */
const toOklab = ([red, green, blue]: Triple): Triple => {
  const [r, g, b] = [toLinear(red), toLinear(green), toLinear(blue)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

// AIDEV-NOTE: Two colors in one cell of the lookup cannot both stay exact. The first one wins. The test finds such pairs.
/** The nearest palette color for each sRGB value. RGBA in sRGB, with red as the fastest axis. */
export const createPaletteLookup = (
  colors: readonly string[]
): Uint8Array<ArrayBuffer> => {
  const palette = colors.map((hex) => {
    const rgb = new Color(hex).getHex(SRGBColorSpace);
    const bytes: Triple = [rgb >> 16, (rgb >> 8) & 0xff, rgb & 0xff];
    const [r, g, b] = bytes;
    return { bytes, lab: toOklab([r / 0xff, g / 0xff, b / 0xff]) };
  });

  const lookup = new Uint8Array(LOOKUP_SIZE ** 3 * 4).fill(0xff);
  const center = (cell: number): number => (cell + 0.5) / LOOKUP_SIZE;
  let offset = 0;
  for (let blue = 0; blue < LOOKUP_SIZE; blue++) {
    for (let green = 0; green < LOOKUP_SIZE; green++) {
      for (let red = 0; red < LOOKUP_SIZE; red++) {
        const lab = toOklab([center(red), center(green), center(blue)]);
        let nearest = palette[0];
        let least = Infinity;
        for (const entry of palette) {
          const distance =
            (entry.lab[0] - lab[0]) ** 2 +
            (entry.lab[1] - lab[1]) ** 2 +
            (entry.lab[2] - lab[2]) ** 2;
          if (distance >= least) continue;
          least = distance;
          nearest = entry;
        }
        lookup.set(nearest.bytes, offset);
        offset += 4;
      }
    }
  }
  // A color of the palette must stay exact, also when the center of its cell is nearer to a different color.
  for (const { bytes } of [...palette].reverse()) {
    const [r, g, b] = bytes.map((byte) => (byte * LOOKUP_SIZE) >> 8);
    lookup.set(bytes, ((b * LOOKUP_SIZE + g) * LOOKUP_SIZE + r) * 4);
  }
  return lookup;
};
