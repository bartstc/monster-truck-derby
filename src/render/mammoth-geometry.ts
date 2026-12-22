import { type BufferGeometry } from "three";

import {
  type BodySize,
  createScaledBuilder,
  MeshBuilder,
  type Point,
  type Tones,
} from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";
import { createTones, type TruckTones } from "./truck-tones";

// AIDEV-NOTE: Mammoth is an original design: a heavy, furry truck with two curved tusks. It shares the closed box
// of Frost, without the fin.

/** The tusk, from the root at the bumper to the tip, in one smooth curve. Each row: x, y, z, half thickness. The tusks
 * bend in toward the center at the tip. */
const TUSK = [
  [0.62, 0.02, 2.3, 0.19],
  [0.65, -0.1, 2.66, 0.18],
  [0.65, -0.09, 3.0, 0.165],
  [0.62, 0.06, 3.3, 0.145],
  [0.57, 0.33, 3.53, 0.125],
  [0.51, 0.66, 3.66, 0.095],
  [0.46, 0.98, 3.68, 0.095],
] as const;
/** The parts of a tusk, from the base to the tip. */
export const TUSK_PARTS = TUSK.length - 1;
/** The glow is larger than the tusk by this distance. In m. */
const GLOW_MARGIN = 0.02;
/** The y and the z of the point around which the trunk turns. */
export const TRUNK_PIVOT = [0.45, 2.65] as const;

/** The open end of the left side pipe. */
export const MAMMOTH_EXHAUST: Point = [1.52, -0.2, -0.74];
/** The boost flames turn out by this angle, so that they pass the rear wheels. */
export const MAMMOTH_FLAME_TURN_RAD = 1.1;

const TUFTS = 6;

/** Mammoth: a round brow over the grille, small eyes and side pipes. The trunk, the tusks and the ridge of fur move, so
 * they are separate meshes in `MammothRig`. */
export const addMammothBody = (mesh: MeshBuilder, tones: TruckTones): void => {
  // A heavy, round brow over the grille
  mesh.block({
    x: [-0.9, 0.9],
    y: [0.3, 0.78],
    z: [2.1, 2.62],
    topX: [-0.7, 0.7],
    topZ: [2.1, 2.4],
    topFrontY: 0.5,
    tones: tones.body,
  });
  // Small eyes under the brow
  mesh.mirrored({
    x: [0.42, 0.62],
    y: [0.4, 0.48],
    z: [2.6, 2.64],
    tones: tones.lamp,
  });
  // Side pipes on the side skirts: a thick chrome pipe from the front wheel to the rear wheel, with bronze heat rings.
  // AIDEV-NOTE: The pipes stand out of the skirt (x 1.14), because the body hides parts inside it.
  mesh.mirrored({
    x: [1.14, 1.34],
    y: [-0.34, -0.12],
    z: [-0.72, 0.72],
    topX: [1.16, 1.3],
    tones: tones.chrome,
  });
  for (let i = 0; i < 4; i++) {
    const z = 0.5 - i * 0.34;
    mesh.mirrored({
      x: [1.13, 1.37],
      y: [-0.36, -0.1],
      z: [z - 0.05, z + 0.05],
      tones: tones.glow,
    });
  }
  // The end of each pipe bends out in front of the rear wheel.
  mesh.mirroredTube([1.24, -0.23, -0.6], MAMMOTH_EXHAUST, 0.1, tones.chrome);
};

/** One boost flame of a side pipe, 1 m along -Z. The view turns it out and moves it to `MAMMOTH_EXHAUST`. */
export const createMammothFlameGeometry = (
  { cyan, magenta }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = new MeshBuilder(atlas);
  // Blocks with clear steps, as in `createFlameGeometry`. The last one is a separate spark.
  for (const { from, to, half, color } of [
    { from: 0, to: 0.22, half: 0.13, color: cyan[2] },
    { from: 0.22, to: 0.48, half: 0.2, color: magenta[2] },
    { from: 0.48, to: 0.72, half: 0.13, color: magenta[1] },
    { from: 0.86, to: 1, half: 0.07, color: magenta[1] },
  ]) {
    mesh.block({
      x: [-half, half],
      y: [-half, half],
      z: [-to, -from],
      tones: [color, color, color],
    });
  }
  return mesh.build();
};

/** Mammoth tail lights: two round lamps on each side, from rows of blocks like a pixel circle. */
export const addMammothTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  for (const [cx, cy] of [
    [0.5, 0.6],
    [0.76, 0.6],
  ] as const) {
    // The half width of each row, from the middle row out
    for (const [row, half] of [
      [0, 0.1],
      [1, 0.09],
      [2, 0.06],
    ] as const) {
      for (const sign of row === 0 ? [0] : [-1, 1]) {
        const y = cy + sign * row * 0.04;
        mesh.mirrored({
          x: [cx - half, cx + half],
          y: [y - 0.02, y + 0.02],
          z,
          tones,
        });
      }
    }
  }
};

/** Two tusks in one color, from bars between the rows. The bars go from the base to the tip. */
export const createMammothTuskGeometry = (
  size: BodySize,
  atlas: PaintAtlas,
  color: string,
  glow: boolean
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const margin = glow ? GLOW_MARGIN : 0;
  for (let i = 0; i < TUSK_PARTS; i++) {
    const [x0, y0, z0, half] = TUSK[i];
    const [x1, y1, z1] = TUSK[i + 1];
    mesh.mirroredTube([x0, y0, z0], [x1, y1, z1], half + margin, [
      color,
      color,
      color,
    ]);
  }
  return mesh.build();
};

/** The trunk: a short block that hangs from its pivot, in the middle over the bumper. */
export const createMammothTrunkGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { body } = createTones(ramps, "mammoth");
  const mesh = createScaledBuilder(atlas, size);
  mesh.block({
    x: [-0.16, 0.16],
    y: [-0.55, 0],
    z: [-0.1, 0.1],
    topX: [-0.2, 0.2],
    tones: [body[1], body[2], body[2]],
  });
  return mesh.build();
};

/** A ridge of fur: thick tufts along the roof and the box that lean back. They go deep, so that the ridge can rise. */
export const createMammothRidgeGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { body } = createTones(ramps, "mammoth");
  const mesh = createScaledBuilder(atlas, size);
  for (let i = 0; i < TUFTS; i++) {
    const z = 0.3 - i * 0.48;
    const y = z > -0.4 ? 1.48 : 1.42 - 0.5 * ((-0.42 - z) / 1.98) ** 2;
    mesh.block({
      x: [-0.28, 0.28],
      y: [y - 0.26, y + (i % 2 === 0 ? 0.32 : 0.24)],
      z: [z - 0.22, z + 0.22],
      topX: [-0.1, 0.1],
      topZ: [z - 0.36, z - 0.16],
      tones: [body[0], body[1], body[2]],
    });
  }
  return mesh.build();
};

/** The eyes in one bright color, larger than the idle eyes. */
export const createMammothEyeGeometry = (
  size: BodySize,
  atlas: PaintAtlas,
  color: string
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  mesh.mirrored({
    x: [0.36, 0.66],
    y: [0.44, 0.62],
    z: [2.6, 2.76],
    tones: [color, color, color],
  });
  return mesh.build();
};
