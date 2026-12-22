import { type BufferGeometry, Matrix4 } from "three";

import { SERVER_FACE_Z, SERVER_UNITS } from "./cyber-geometry";
import { addFrostFin, addFrostGills, FIN_PIVOT } from "./frost-geometry";
import { type BodySize, createScaledBuilder, type Tones } from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";

/** The glow parts that show only for a loaded power, one mesh each, so that the view can show each part alone. */

const flat = (color: Tones[number]): Tones => [color, color, color];

/** Cyberpunk: the two status LEDs of one server unit, on the left of its front plate. */
export const createServerLedGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  unit: number
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const [low, high] = SERVER_UNITS[unit];
  const y = (low + high) / 2;
  for (const [x, color] of [
    [-0.46, ramps.cyan[2]],
    [-0.36, ramps.acid[1]],
  ] as const) {
    mesh.block({
      x: [x - 0.03, x + 0.03],
      y: [y - 0.03, y + 0.03],
      z: [SERVER_FACE_Z - 0.04, SERVER_FACE_Z - 0.02],
      tones: flat(color),
    });
  }
  return mesh.build();
};

/** Cyberpunk: a bright light at the antenna tip that flashes while the EMP charges. */
export const createAntennaFlashGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  mesh.block({
    x: [0.36, 0.48],
    y: [1.93, 2.05],
    z: [-1.36, -1.24],
    tones: flat(ramps.cyan[2]),
  });
  return mesh.build();
};

/** Frost in Cryo Mode: the bright gills. */
export const createFrostGlowGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  addFrostGills(mesh, flat(ramps.cyan[2]), 0.02);
  return mesh.build();
};

/** Frost in Cryo Mode: a bright fin over the ice fin, relative to `FIN_PIVOT`, so that the view can make it grow. */
export const createFrostFinGlowGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const [y, z] = FIN_PIVOT;
  mesh.transform.multiply(new Matrix4().makeTranslation(0, -y, -z));
  addFrostFin(mesh, ramps.chrome[1], ramps.cyan[2], ramps.chrome[1], 0.03);
  return mesh.build();
};

/** Dracula with Drain loaded: crimson fangs. */
export const createFangGlowGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  mesh.mirrored({
    x: [0.53, 0.59],
    y: [-0.17, 0.34],
    z: [2.82, 2.94],
    topX: [0.55, 0.57],
    tones: flat(ramps.blood[2]),
  });
  return mesh.build();
};
