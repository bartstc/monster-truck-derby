import { type BufferGeometry } from "three";

import { SERVER_FACE_Z, SERVER_UNITS } from "./cyber-geometry";
import {
  type BodySize,
  MeshBuilder,
  MODEL_HALF_SIZE,
  type Tones,
} from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";

/** The glow parts that show only for a loaded power, one mesh each, so that the view can show each part alone. */

const scaled = (atlas: PaintAtlas, size: BodySize): MeshBuilder => {
  const mesh = new MeshBuilder(atlas);
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    size.halfLength / MODEL_HALF_SIZE.z
  );
  return mesh;
};

const flat = (color: Tones[number]): Tones => [color, color, color];

/** Cyberpunk: the two status LEDs of one server unit, on the left of its front plate. */
export const createServerLedGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  unit: number
): BufferGeometry => {
  const mesh = scaled(atlas, size);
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
  const mesh = scaled(atlas, size);
  mesh.block({
    x: [0.36, 0.48],
    y: [1.93, 2.05],
    z: [-1.36, -1.24],
    tones: flat(ramps.cyan[2]),
  });
  return mesh.build();
};

/** Frost in Cryo Mode: a white-cyan skin on the crystal fin and on the door cracks. */
export const createFrostGlowGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = scaled(atlas, size);
  const white = flat(ramps.chrome[1]);
  const ice = flat(ramps.cyan[2]);
  mesh.block({
    x: [-0.12, 0.12],
    y: [1.2, 2.33],
    z: [-2.12, -0.68],
    topX: [-0.04, 0.04],
    topZ: [-2.37, -2.02],
    tones: white,
  });
  for (const [z, slant] of [
    [-0.4, 0.16],
    [-0.1, -0.12],
    [0.2, 0.14],
  ] as const) {
    mesh.mirrored({
      x: [1.04, 1.06],
      y: [0.2, 0.52],
      z: [z, z + 0.05],
      topZ: [z + slant, z + slant + 0.05],
      tones: ice,
    });
  }
  return mesh.build();
};

/** Dracula with Drain loaded: crimson fangs. */
export const createFangGlowGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = scaled(atlas, size);
  mesh.mirrored({
    x: [0.53, 0.59],
    y: [-0.17, 0.34],
    z: [2.82, 2.94],
    topX: [0.55, 0.57],
    tones: flat(ramps.blood[2]),
  });
  return mesh.build();
};

/** Mammoth with Stampede loaded: amber eyes. */
export const createMammothEyeGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = scaled(atlas, size);
  mesh.mirrored({
    x: [0.41, 0.63],
    y: [0.39, 0.49],
    z: [2.64, 2.67],
    tones: flat(ramps.hazard[1]),
  });
  return mesh.build();
};
