import { type BufferGeometry } from "three";

import {
  type BodySize,
  MeshBuilder,
  MODEL_HALF_SIZE,
  type Tones,
} from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";
import { type TruckTones } from "./truck-tones";

// AIDEV-NOTE: Dracula is an original vampire truck. Do not copy the head, horns or tongue of an existing character.

/** The cape hangs from the rear of the roof over the bed, in rows. Each row is one step lower. */
const CAPE_ROWS = 5;
const CAPE_COLUMNS = 6;
const CAPE_TOP: readonly [number, number] = [1.44, -0.42];
const CAPE_ROW_LENGTH = 0.36;
const CAPE_HALF_WIDTH = 0.72;
/** The number of flutter frames. The view shows them in turn. */
export const CAPE_FRAMES = 4;

const scaled = (mesh: MeshBuilder, size: BodySize): void => {
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    size.halfLength / MODEL_HALF_SIZE.z
  );
};

/** The monster mouth at the front: the upper jaw, the lower jaw as the bumper, and the fangs. */
const addMouth = (mesh: MeshBuilder, tones: TruckTones): void => {
  // The upper jaw comes forward over the mouth, with a heavy brow
  mesh.block({
    x: [-0.94, 0.94],
    y: [0.3, 0.76],
    z: [2.2, 2.82],
    topX: [-0.84, 0.84],
    topZ: [2.2, 2.66],
    tones: tones.body,
  });
  // The lower jaw is the bumper. It is wide and juts out.
  mesh.block({
    x: [-1.12, 1.12],
    y: [-0.3, 0.0],
    z: [2.2, 2.98],
    topX: [-1.04, 1.04],
    topZ: [2.2, 2.9],
    tones: tones.frame,
  });
  mesh.mirrored({
    x: [0.98, 1.16],
    y: [-0.3, 0.12],
    z: [2.6, 3.0],
    topZ: [2.6, 2.86],
    tones: tones.body,
  });
  // The dark mouth around the throat
  mesh.block({
    x: [-0.86, 0.86],
    y: [0.0, 0.3],
    z: [2.2, 2.6],
    tones: tones.frame,
  });
  // Two long fangs that point down, and small teeth between them
  // They stand in front of the jaws, so they show well from the front.
  mesh.mirrored({
    x: [0.54, 0.58],
    y: [-0.16, 0.34],
    z: [2.83, 2.93],
    topX: [0.42, 0.68],
    tones: tones.bone,
  });
  for (const x of [-0.3, -0.1, 0.1, 0.3]) {
    mesh.block({
      x: [x - 0.01, x + 0.01],
      y: [0.12, 0.32],
      z: [2.83, 2.9],
      topX: [x - 0.07, x + 0.07],
      tones: tones.bone,
    });
  }
  for (const x of [-0.8, -0.2, 0.2, 0.8]) {
    mesh.block({
      x: [x - 0.07, x + 0.07],
      y: [0.0, 0.18],
      z: [2.9, 2.98],
      topX: [x - 0.01, x + 0.01],
      tones: tones.bone,
    });
  }
  // A crimson seam on the edge of the lower jaw and on the middle of the hood
  mesh.block({
    x: [-1.12, 1.12],
    y: [-0.3, -0.26],
    z: [2.98, 3.01],
    tones: tones.neon,
  });
  mesh.block({
    x: [-0.03, 0.03],
    y: [0.8, 0.83],
    z: [1.0, 2.2],
    tones: tones.neon,
  });
};

/** The high collar fins, the bat-wing ribs on the doors and the twin stacks. */
const addGothic = (mesh: MeshBuilder, tones: TruckTones): void => {
  // AIDEV-NOTE: The collar fins are higher than the roof, so the collision `shell` in the truck data does not include them.
  // Collar fins behind the cabin, swept out and back, lined with crimson on the inside
  mesh.mirrored({
    x: [0.62, 0.76],
    y: [0.9, 1.96],
    z: [-0.78, -0.46],
    topX: [0.9, 0.96],
    topZ: [-0.92, -0.82],
    tones: tones.body,
  });
  mesh.mirrored({
    x: [0.6, 0.62],
    y: [1.0, 1.84],
    z: [-0.74, -0.5],
    topX: [0.86, 0.88],
    topZ: [-0.9, -0.82],
    tones: tones.neon,
  });
  // Bat-wing ribs on the doors: three bones that spread from one shoulder
  const shoulder = [1.03, 0.62, 0.42] as const;
  for (const [y, z] of [
    [0.12, 0.62],
    [0.08, 0.06],
    [0.16, -0.5],
  ] as const) {
    mesh.mirroredTube(shoulder, [1.03, y, z], 0.03, tones.neon);
  }
  mesh.mirroredTube([1.03, 0.62, -0.6], shoulder, 0.03, tones.neon);
  // Twin exhaust stacks behind the cabin, outside the cape
  mesh.mirroredTube([0.86, 0.78, -1.0], [0.9, 1.56, -1.12], 0.08, tones.chrome);
  mesh.mirrored({
    x: [0.8, 1.0],
    y: [1.56, 1.62],
    z: [-1.22, -1.02],
    tones: tones.frame,
  });
};

export const addDraculaBody = (mesh: MeshBuilder, tones: TruckTones): void => {
  addMouth(mesh, tones);
  addGothic(mesh, tones);
};

/** Everything that glows and pulses on Dracula: the throat, the eye slits and the tips of the stacks. */
export const createDraculaGlowGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { blood } = ramps;
  const mesh = new MeshBuilder(atlas);
  scaled(mesh, size);
  const hot: Tones = [blood[2], blood[2], blood[2]];
  const deep: Tones = [blood[1], blood[1], blood[1]];
  // The glowing throat, deep in the mouth
  mesh.block({ x: [-0.6, 0.6], y: [0.04, 0.26], z: [2.6, 2.62], tones: deep });
  mesh.block({ x: [-0.3, 0.3], y: [0.08, 0.22], z: [2.62, 2.64], tones: hot });
  // Two eye slits on the windshield. They slant up to the sides, so the truck looks angry.
  mesh.mirrored({
    x: [0.16, 0.66],
    y: [1.08, 1.16],
    z: [0.77, 0.83],
    topX: [0.24, 0.7],
    topZ: [0.67, 0.73],
    tones: hot,
  });
  // The tips of the stacks
  mesh.mirrored({
    x: [0.84, 0.96],
    y: [1.62, 1.64],
    z: [-1.18, -1.06],
    tones: deep,
  });
  return mesh.build();
};

/**
 * One frame of the ragged cape. The rows step down to the rear. `frame` moves a wave through them.
 * The bottom faces are crimson, so the inside of the cape shows its lining.
 */
export const createDraculaCapeGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  frame: number
): BufferGeometry => {
  const { blood, ink } = ramps;
  const mesh = new MeshBuilder(atlas);
  scaled(mesh, size);
  const cloth: Tones = [blood[1], ink[0], blood[0]];
  const [topY, topZ] = CAPE_TOP;
  const column = (CAPE_HALF_WIDTH * 2) / CAPE_COLUMNS;
  for (let row = 0; row < CAPE_ROWS; row++) {
    for (let c = 0; c < CAPE_COLUMNS; c++) {
      // A wave that goes along the cape and across it. It grows to the free end.
      const phase = ((frame / CAPE_FRAMES + row * 0.22 + c * 0.13) % 1) * 2;
      const lift = (phase < 1 ? phase : 2 - phase) * 0.06 * row;
      const y = topY - row * 0.1 + lift;
      // The free end is ragged: the columns end at different lengths.
      const ragged =
        row === CAPE_ROWS - 1 ? [0, 0.18, 0.06, 0.22, 0.04, 0.16][c] : 0;
      const z0 = topZ - row * CAPE_ROW_LENGTH;
      const x0 = -CAPE_HALF_WIDTH + c * column;
      mesh.block({
        x: [x0, x0 + column],
        y: [y - 0.04, y],
        z: [z0 - CAPE_ROW_LENGTH - 0.02 - ragged, z0],
        tones: cloth,
      });
    }
  }
  return mesh.build();
};

/** Dracula tail lights: a fang on each side that points down, and a thin bar between them. */
export const addDraculaTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  mesh.mirrored({
    x: [0.66, 0.7],
    y: [0.26, 0.72],
    z,
    topX: [0.46, 0.86],
    tones,
  });
  mesh.block({ x: [-0.4, 0.4], y: [0.62, 0.66], z, tones });
};
