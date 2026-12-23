import { type BufferGeometry } from "three";

import {
  type BodySize,
  MeshBuilder,
  MODEL_HALF_SIZE,
  type Point,
  type Tones,
} from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";
import { type TruckTones } from "./truck-tones";

// AIDEV-NOTE: Thunder parts. The glowing cells and tips are in `createThunderGlowGeometry`, so that they can flicker.

/** The middle of the top load of the left coil and of the core coil. The arcs start here. */
export const THUNDER_COIL_TOP: Point = [0.55, 1.86, -1.0];
export const THUNDER_CORE_TOP: Point = [0, 1.55, -1.62];
/** The same for the small left coil on the front corner of the hood. */
export const THUNDER_FRONT_TOP: Point = [0.62, 1.26, 1.92];

/** The hammer-head ram with a headlight bar. */
export const addThunderRam = (mesh: MeshBuilder, tones: TruckTones): void => {
  mesh.block({
    x: [-1.2, 1.2],
    y: [-0.2, 0.36],
    z: [2.36, 2.72],
    topX: [-1.1, 1.1],
    topZ: [2.36, 2.62],
    tones: tones.frame,
  });
  mesh.mirrored({
    x: [0.9, 1.26],
    y: [-0.26, 0.42],
    z: [2.44, 2.8],
    topZ: [2.44, 2.7],
    tones: tones.chrome,
  });
  mesh.mirroredTube([0.5, 0, 2.2], [0.5, 0, 2.4], 0.1, tones.chrome);
  // Hood vents
  for (const x of [0.32, 0.5]) {
    mesh.mirrored({
      x: [x, x + 0.1],
      y: [0.72, 0.8],
      z: [1.0, 1.24],
      tones: tones.frame,
    });
  }
};

/** The core coil on the floor of the bed: lower and thicker than the two side coils. */
const addCoreCoil = (mesh: MeshBuilder, tones: TruckTones): void => {
  const [, top, z] = THUNDER_CORE_TOP;
  mesh.block({
    x: [-0.4, 0.4],
    y: [0.4, 0.62],
    z: [z - 0.38, z + 0.38],
    topX: [-0.3, 0.3],
    topZ: [z - 0.28, z + 0.28],
    tones: tones.frame,
  });
  mesh.block({
    x: [-0.13, 0.13],
    y: [0.62, top - 0.1],
    z: [z - 0.13, z + 0.13],
    tones: tones.frame,
  });
  for (let y = 0.7; y < top - 0.18; y += 0.17) {
    mesh.block({
      x: [-0.2, 0.2],
      y: [y, y + 0.08],
      z: [z - 0.2, z + 0.2],
      tones: tones.lamp,
    });
  }
  // The same round top load as on the side coils, but larger
  for (const [x, depth] of [
    [0.38, 0.16],
    [0.16, 0.38],
    [0.3, 0.3],
  ] as const) {
    mesh.block({
      x: [-x, x],
      y: [top - 0.1, top + 0.1],
      z: [z - depth, z + depth],
      tones: tones.chrome,
    });
  }
};

/** The two small coils on the front corners of the hood. They have the same parts as the side coils. */
const addFrontCoils = (mesh: MeshBuilder, tones: TruckTones): void => {
  const [x, top, z] = THUNDER_FRONT_TOP;
  const layer = (
    half: number,
    y: readonly [number, number],
    layerTones: Tones,
    depth = half
  ) =>
    mesh.mirrored({
      x: [x - half, x + half],
      y,
      z: [z - depth, z + depth],
      tones: layerTones,
    });
  layer(0.15, [0.68, 0.82], tones.frame);
  layer(0.06, [0.82, top - 0.07], tones.frame);
  for (let y = 0.85; y < top - 0.12; y += 0.12) {
    layer(0.09, [y, y + 0.07], tones.lamp);
  }
  // Two crossed blocks make a round top load.
  layer(0.19, [top - 0.07, top + 0.07], tones.chrome, 0.11);
  layer(0.11, [top - 0.07, top + 0.07], tones.chrome, 0.19);
};

/** Armor skirts, the frames of the capacitor cells, the cables, the coils, the stacks and the spoiler. */
export const addThunderRig = (mesh: MeshBuilder, tones: TruckTones): void => {
  // Armor skirts over the side skirts
  mesh.mirrored({
    x: [1.08, 1.22],
    y: [-0.3, 0.02],
    z: [-0.62, 0.62],
    topX: [1.08, 1.16],
    tones: tones.body,
  });
  // The frame of the stacked capacitor cells
  mesh.mirrored({
    x: [1.08, 1.2],
    y: [0.04, 0.6],
    z: [-0.58, 0.58],
    tones: tones.frame,
  });
  // Cables from the cells to the coils
  mesh.mirroredTube([1.12, 0.58, -0.5], [0.62, 0.86, -1.0], 0.03, tones.frame);
  // Tesla coils: a wide base, a tall coil of tight amber windings, and a big round top load like a donut
  mesh.mirrored({
    x: [0.34, 0.76],
    y: [0.78, 0.94],
    z: [-1.21, -0.79],
    topX: [0.39, 0.71],
    topZ: [-1.16, -0.84],
    tones: tones.frame,
  });
  mesh.mirroredTube([0.55, 0.94, -1.0], [0.55, 1.78, -1.0], 0.09, tones.frame);
  for (let y = 0.97; y < 1.74; y += 0.07) {
    mesh.mirrored({
      x: [0.45, 0.65],
      y: [y, y + 0.045],
      z: [-1.1, -0.9],
      tones: tones.lamp,
    });
  }
  // The top load: two crossed blocks and a wide middle make a round, flat shape
  mesh.mirrored({
    x: [0.27, 0.83],
    y: [1.78, 1.94],
    z: [-1.11, -0.89],
    tones: tones.chrome,
  });
  mesh.mirrored({
    x: [0.44, 0.66],
    y: [1.78, 1.94],
    z: [-1.28, -0.72],
    tones: tones.chrome,
  });
  mesh.mirrored({
    x: [0.33, 0.77],
    y: [1.8, 1.92],
    z: [-1.22, -0.78],
    tones: tones.chrome,
  });
  addCoreCoil(mesh, tones);
  addFrontCoils(mesh, tones);
  // Twin exhaust stacks behind the cabin
  mesh.mirroredTube(
    [0.82, 0.78, -0.82],
    [0.82, 1.5, -0.86],
    0.07,
    tones.chrome
  );
  mesh.mirrored({
    x: [0.74, 0.9],
    y: [1.5, 1.56],
    z: [-0.94, -0.78],
    tones: tones.frame,
  });
  // Flat spoiler with a bolt cutout in the middle
  mesh.mirrored({
    x: [0.6, 0.72],
    y: [0.78, 0.92],
    z: [-2.3, -2.1],
    tones: tones.frame,
  });
  mesh.mirrored({
    x: [0.18, 1.06],
    y: [0.9, 0.98],
    z: [-2.48, -2.06],
    topZ: [-2.48, -2.14],
    tones: tones.body,
  });
};

/** Everything that glows and flickers on Thunder: cells, coil tips, vents, the roof bolt and the headlight bar. */
export const createThunderGlowGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { volt, cyan } = ramps;
  const mesh = new MeshBuilder(atlas);
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    size.halfLength / MODEL_HALF_SIZE.z
  );
  const hot: Tones = [volt[1], volt[1], volt[1]];
  const amber: Tones = [volt[0], volt[0], volt[0]];
  const ice: Tones = [cyan[2], cyan[2], cyan[2]];
  // Capacitor cells: two rows of three
  for (const y of [0.08, 0.34]) {
    for (const z of [-0.54, -0.16, 0.22]) {
      mesh.mirrored({
        x: [1.2, 1.23],
        y: [y, y + 0.2],
        z: [z, z + 0.32],
        tones: y < 0.2 ? amber : hot,
      });
    }
  }
  // Coil tips: a spark point on each top load, and an arc in zig-zags between the two coils
  mesh.mirrored({
    x: [0.51, 0.59],
    y: [1.94, 2.1],
    z: [-1.04, -0.96],
    tones: hot,
  });
  const [frontX, frontY, frontZ] = THUNDER_FRONT_TOP;
  mesh.mirrored({
    x: [frontX - 0.05, frontX + 0.05],
    y: [frontY + 0.07, frontY + 0.2],
    z: [frontZ - 0.05, frontZ + 0.05],
    tones: hot,
  });
  const [, coreY, coreZ] = THUNDER_CORE_TOP;
  mesh.block({
    x: [-0.06, 0.06],
    y: [coreY + 0.1, coreY + 0.28],
    z: [coreZ - 0.06, coreZ + 0.06],
    tones: hot,
  });
  const arc = [
    [0.27, 1.86, 0.18, 1.98],
    [0.18, 1.98, 0.09, 1.88],
    [0.09, 1.88, 0, 2.0],
  ] as const;
  for (const [x0, y0, x1, y1] of arc) {
    mesh.mirroredTube([x0, y0, -1.0], [x1, y1, -1.0], 0.018, ice);
  }
  // Hood vents
  for (const x of [0.33, 0.51]) {
    mesh.mirrored({
      x: [x, x + 0.08],
      y: [0.8, 0.82],
      z: [1.02, 1.22],
      tones: hot,
    });
  }
  // Headlight bar on the ram
  mesh.block({
    x: [-0.86, 0.86],
    y: [0.08, 0.22],
    z: [2.72, 2.75],
    tones: hot,
  });
  mesh.mirrored({
    x: [0.92, 1.1],
    y: [0.1, 0.2],
    z: [2.8, 2.83],
    tones: ice,
  });
  // Zig-zag bolt light bar on the roof. Not higher than the roof, see `addCabin`.
  const zig = [
    [-0.6, -0.28, 0.5, 0.56],
    [-0.36, 0.02, 0.44, 0.5],
    [-0.06, 0.32, 0.5, 0.56],
    [0.24, 0.6, 0.44, 0.5],
  ] as const;
  for (const [x0, x1, z0, z1] of zig) {
    mesh.block({ x: [x0, x1], y: [1.42, 1.48], z: [z0, z1], tones: hot });
  }
  // The bolt in the cutout of the spoiler, from two slanted blocks
  mesh.block({
    x: [-0.02, 0.12],
    y: [0.9, 0.98],
    z: [-2.3, -2.08],
    topX: [-0.12, 0.02],
    tones: hot,
  });
  mesh.block({
    x: [-0.12, 0.02],
    y: [0.9, 0.98],
    z: [-2.48, -2.3],
    tones: hot,
  });
  return mesh.build();
};

/** Thunder tail lights: a zig-zag bolt on each side. `z` is the depth on the tailgate. */
export const addThunderTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  mesh.mirrored({ x: [0.56, 0.86], y: [0.52, 0.6], z, tones });
  mesh.mirrored({
    x: [0.5, 0.64],
    y: [0.36, 0.52],
    z,
    topX: [0.58, 0.72],
    tones,
  });
  mesh.mirrored({ x: [0.3, 0.6], y: [0.28, 0.36], z, tones });
};
