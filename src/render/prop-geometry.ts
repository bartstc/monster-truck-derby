import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { type Ramps } from "./paint-map";

/** Gives the geometry one color and flat faces, and deletes the original. */
const paint = (geometry: BufferGeometry, hex: string): BufferGeometry => {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  geometry.dispose();
  flat.deleteAttribute("uv");
  flat.computeVertexNormals();
  const { r, g, b } = new Color(hex);
  const colors = Array.from(
    { length: flat.getAttribute("position").count },
    () => [r, g, b]
  ).flat();
  flat.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return flat;
};

/** A box with its center at x and z, and its lower side at y. `taper` makes the top shorter. */
const box = (
  hex: string,
  [width, height, length]: readonly [number, number, number],
  [x, y, z]: readonly [number, number, number],
  taper = 1
): BufferGeometry => {
  const geometry = new BoxGeometry(width, height, length);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > 0) position.setZ(i, position.getZ(i) * taper);
  }
  return paint(geometry.translate(x, y + height / 2, z), hex);
};

/** A cylinder that stands on y. */
const drum = (
  hex: string,
  radius: number,
  height: number,
  y: number
): BufferGeometry =>
  paint(
    new CylinderGeometry(radius, radius, height, 8).translate(
      0,
      y + height / 2,
      0
    ),
    hex
  );

const merge = (parts: BufferGeometry[]): BufferGeometry => {
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
};

const wheels = (hex: string): BufferGeometry[] =>
  // One wheel is missing. It is a wreck.
  [
    [0.8, 1.35],
    [-0.8, 1.35],
    [0.8, -1.35],
  ].map(([x, z]) => box(hex, [0.3, 0.6, 0.6], [x, 0, z]));

const createSedan = ({ ink, navy, chrome, violet }: Ramps) =>
  merge([
    ...wheels(ink[0]),
    box(navy[1], [1.8, 0.55, 4.4], [0, 0.35, 0]),
    box(ink[0], [1.6, 0.5, 2.4], [0, 0.9, -0.2], 0.7),
    box(navy[2], [1.55, 0.08, 1.6], [0, 1.4, -0.2]),
    box(violet[1], [1.5, 0.06, 1], [0.1, 0.9, 1.6]),
    box(chrome[0], [1.7, 0.12, 0.1], [0, 0.45, 2.22]),
  ]);

const createVan = ({ ink, navy, chrome }: Ramps) =>
  merge([
    ...wheels(ink[0]),
    box(navy[2], [1.9, 1.5, 3.2], [0, 0.4, -0.7]),
    box(navy[1], [1.9, 0.7, 1.3], [0, 0.4, 1.5]),
    box(ink[0], [1.75, 0.65, 0.9], [0, 1.1, 1.2], 0.6),
    box(navy[0], [1.94, 0.3, 2.6], [0, 0.9, -0.7]),
    box(chrome[0], [1.8, 0.14, 0.1], [0, 0.45, 2.16]),
  ]);

const createBarrel = ({ navy, chrome, ink }: Ramps) =>
  merge([
    drum(navy[2], 0.42, 1.15, 0),
    drum(chrome[0], 0.46, 0.1, 0.35),
    drum(chrome[0], 0.46, 0.1, 0.75),
    drum(ink[0], 0.34, 0.02, 1.15),
  ]);

const createTires = ({ ink, navy }: Ramps) =>
  merge(
    [0, 1, 2, 3].flatMap((i) => [
      drum(i % 2 ? navy[0] : ink[0], 0.75, 0.36, i * 0.4),
      drum(navy[1], 0.62, 0.04, i * 0.4 + 0.36),
    ])
  );

/** A traffic cone with a light stripe. */
const createCone = ({ hazard, chrome }: Ramps) =>
  merge([
    box(hazard[0], [0.5, 0.05, 0.5], [0, 0, 0]),
    paint(
      new CylinderGeometry(0.06, 0.2, 0.55, 6).translate(0, 0.325, 0),
      hazard[1]
    ),
    paint(
      new CylinderGeometry(0.1, 0.14, 0.1, 6).translate(0, 0.3, 0),
      chrome[1]
    ),
  ]);

/** A board with an arrow to the right. The arrow emits light. The front is +Z. */
const createSign = ({ ink, navy, acid }: Ramps) =>
  merge([
    box(navy[1], [0.14, 2.2, 0.14], [-1.1, 0, 0]),
    box(navy[1], [0.14, 2.2, 0.14], [1.1, 0, 0]),
    box(ink[0], [3, 1.1, 0.14], [0, 1.3, 0]),
    box(acid[1], [1.3, 0.16, 0.06], [-0.2, 1.77, 0.1]),
    box(acid[1], [0.16, 0.5, 0.06], [0.5, 1.6, 0.1]),
    box(acid[1], [0.16, 0.2, 0.06], [0.75, 1.75, 0.1]),
  ]);

/** The shapes that `src/data/arena-props/` can use. The center is on the floor. */
export const PROP_SHAPES = {
  sedan: createSedan,
  van: createVan,
  barrel: createBarrel,
  tires: createTires,
  cone: createCone,
  sign: createSign,
} as const;

export type PropType = keyof typeof PROP_SHAPES;

/** One part of a fence, along X. */
export const createFenceGeometry = (
  { navy, violet }: Ramps,
  length: number
): BufferGeometry =>
  merge([
    box(navy[1], [0.22, 2.6, 0.22], [-length / 2, 0, 0]),
    box(navy[1], [length, 0.14, 0.12], [0, 2.3, 0]),
    box(navy[1], [length, 0.14, 0.12], [0, 0.3, 0]),
    ...Array.from({ length: Math.floor(length / 0.5) }, (_, i) =>
      box(
        i % 5 === 2 ? violet[0] : navy[0],
        [0.4, i % 4 === 1 ? 1.8 : 2.1, 0.06],
        [(i + 0.5) * 0.5 - length / 2, 0.15, 0]
      )
    ),
  ]);

/** A post for the end of a cable. */
export const createPostGeometry = (
  { navy }: Ramps,
  height: number
): BufferGeometry =>
  merge([
    box(navy[1], [0.8, 0.5, 0.8], [0, 0, 0]),
    box(navy[1], [0.28, height + 0.3, 0.28], [0, 0, 0]),
  ]);

/** The shade of a lamp. Its lower side is at 0. */
export const createLampShadeGeometry = ({
  navy,
  chrome,
}: Ramps): BufferGeometry =>
  merge([
    box(navy[2], [1.1, 0.16, 1.1], [0, 0, 0]),
    box(navy[1], [0.6, 0.2, 0.6], [0, 0.16, 0]),
    box(chrome[0], [0.14, 0.4, 0.14], [0, 0.36, 0]),
  ]);
