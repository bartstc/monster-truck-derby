import {
  Color,
  DataTexture,
  NearestFilter,
  SRGBColorSpace,
  type Texture,
} from "three";

/** The data in `src/data/truck-paint/`. Each character of a map is one texel. */
export interface PaintData {
  /** `brightness` makes the color darker, 0..1. Refer to `dim`. */
  legend: Record<string, { ramp: string; step: number; brightness?: number }>;
  /** Rows from the top to the bottom. All rows of a map have the same length. */
  maps: Record<string, string[]>;
}

export type Ramps = Record<string, string[]>;

/** The place of a map in the atlas, 0..1. */
export interface PaintArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface PaintAtlas {
  width: number;
  height: number;
  /** RGBA in sRGB, row by row. */
  pixels: Uint8Array;
  areas: Record<string, PaintArea>;
  /** A white texel, for faces that use only their vertex color. */
  blank: PaintArea;
}

/**
 * AIDEV-NOTE: A dark share of a ramp color. The palette pass maps the lit result to the palette (D041).
 * It gives a paint that is not white in bright light, and a yellow that is no neon light.
 */
export const dim = (hex: string, brightness: number): string =>
  `#${new Color(hex).multiplyScalar(brightness).getHexString()}`;

/** Puts all maps below each other in one picture. The first row is white. */
export const composePaintAtlas = (
  { legend, maps }: PaintData,
  ramps: Ramps
): PaintAtlas => {
  const entries = Object.entries(maps);
  const width = Math.max(...entries.map(([, rows]) => rows[0].length));
  const height =
    1 + entries.reduce((total, [, rows]) => total + rows.length, 0);
  const pixels = new Uint8Array(width * height * 4).fill(0xff);
  const areas: Record<string, PaintArea> = {};

  let y = 1;
  for (const [name, rows] of entries) {
    areas[name] = {
      left: 0,
      right: rows[0].length / width,
      top: y / height,
      bottom: (y + rows.length) / height,
    };
    for (const row of rows) {
      if (row.length !== rows[0].length) {
        throw new Error(`Paint map "${name}" has rows of different lengths`);
      }
      [...row].forEach((character, x) => {
        const color = legend[character];
        const hex = color && ramps[color.ramp]?.[color.step];
        if (!hex) {
          throw new Error(`Paint map "${name}" has no color "${character}"`);
        }
        const rgb = new Color(dim(hex, color.brightness ?? 1)).getHex(
          SRGBColorSpace
        );
        pixels.set(
          [rgb >> 16, (rgb >> 8) & 0xff, rgb & 0xff],
          (y * width + x) * 4
        );
      });
      y++;
    }
  }

  const u = 0.5 / width;
  const v = 0.5 / height;
  return {
    width,
    height,
    pixels,
    areas,
    blank: { left: u, right: u, top: v, bottom: v },
  };
};

export const createPaintTexture = (atlas: PaintAtlas): Texture => {
  const texture = new DataTexture(atlas.pixels, atlas.width, atlas.height);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
};
