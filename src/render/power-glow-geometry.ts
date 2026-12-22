import { type BufferGeometry, Matrix4 } from "three";

import { addFrostFin, addFrostGills, FIN_PIVOT } from "./frost-geometry";
import { type BodySize, createScaledBuilder, type Tones } from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";

/** The glow parts that show only for a loaded power, one mesh each, so that the view can show each part alone. */

const flat = (color: Tones[number]): Tones => [color, color, color];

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
