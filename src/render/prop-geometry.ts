import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { type Ramps } from "./paint-map";

/** Gives the geometry one color and flat faces, and deletes the original. */
export const paint = (
  geometry: BufferGeometry,
  hex: string
): BufferGeometry => {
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
export const box = (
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
export const drum = (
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

export const merge = (parts: BufferGeometry[]): BufferGeometry => {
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

/** A sphere with few faces, for leaves. */
const ball = (
  hex: string,
  radius: number,
  [x, y, z]: readonly [number, number, number]
): BufferGeometry =>
  paint(new IcosahedronGeometry(radius, 1).translate(x, y, z), hex);

/** One of the colors for a place. It has no visible pattern, and it is the same in each match. */
export const pick = (colors: readonly string[], a: number, b: number): string =>
  colors[(a * a * 7 + b * 13 + a * b * 5) % colors.length];

const STAND_WIDTH = 12;
const STAND_ROWS = 7;
const SEAT = 0.75;

/** One part of the stands. The rows go up to the back, above the wall of the arena. The front is +Z. */
const createStand = ({ bank, metal, ground, stripe }: Ramps) => {
  // Muted colors, so that the trucks stay the brightest objects.
  const crowd = [
    ground[2],
    ground[4],
    bank[1],
    ground[5],
    stripe[1],
    metal[1],
    ground[3],
    bank[2],
    metal[0],
  ];
  const seats = Math.floor(STAND_WIDTH / SEAT) - 1;
  return merge([
    box(bank[1], [STAND_WIDTH, 6.6, 0.5], [0, 0, 0.2]),
    ...Array.from({ length: STAND_ROWS }, (_, row) => {
      const top = 6.4 + row * 0.9;
      const z = -0.9 - row * 1.5;
      return [
        box(bank[row % 2], [STAND_WIDTH, top, 1.5], [0, 0, z]),
        ...Array.from({ length: seats }, (_, i) => ({ i }))
          // Some seats are empty.
          .filter(({ i }) => (i * i * 3 + row * 7 + i) % 6 !== 0)
          .map(({ i }) =>
            box(
              pick(crowd, i + row * 3, row),
              [0.5, 0.75 + ((i * 5 + row * 3) % 3) * 0.12, 0.5],
              [(i + 1 - (seats + 1) / 2) * SEAT, top, z]
            )
          ),
      ];
    }).flat(),
    box(metal[0], [STAND_WIDTH, 14.5, 0.4], [0, 0, -0.9 - STAND_ROWS * 1.5]),
  ]);
};

/** The big screen behind the stands. The front is +Z. */
const createScreen = ({ bank, metal, stripe, ground }: Ramps) =>
  merge([
    box(metal[0], [0.8, 14, 0.8], [-6, 0, -0.6]),
    box(metal[0], [0.8, 14, 0.8], [6, 0, -0.6]),
    box(metal[0], [18, 9.4, 0.8], [0, 13, 0]),
    box(bank[0], [17, 8.4, 0.1], [0, 13.5, 0.4]),
    // The front of a truck, in large pixels.
    box(ground[5], [8, 2, 0.1], [0, 16.4, 0.5]),
    box(bank[3], [5.4, 1.2, 0.1], [0, 18.4, 0.5]),
    box(stripe[2], [8, 0.5, 0.1], [0, 17.2, 0.6]),
    box(metal[1], [2.4, 2.4, 0.1], [-3.8, 14.2, 0.6]),
    box(metal[1], [2.4, 2.4, 0.1], [3.8, 14.2, 0.6]),
  ]);

/** A tower with twelve floodlights. The front is +Z. */
const createFloodlight = ({ metal, bank }: Ramps) =>
  merge([
    box(metal[0], [2, 0.8, 2], [0, 0, 0]),
    box(metal[1], [0.3, 13, 0.3], [-0.7, 0, 0]),
    box(metal[1], [0.3, 13, 0.3], [0.7, 0, 0]),
    ...[2, 4, 6, 8, 10].map((y) => box(metal[0], [1.4, 0.2, 0.2], [0, y, 0])),
    box(metal[0], [5, 3.6, 0.4], [0, 12, 0]),
    ...[0, 1, 2].flatMap((row) =>
      [-1.8, -0.6, 0.6, 1.8].map((x) =>
        box(bank[3], [0.8, 0.8, 0.3], [x, 12.2 + row * 1.15, 0.3])
      )
    ),
  ]);

/** A part of the front of the mall. `door` makes the entrance. The front is +Z. */
const createMall =
  (door: boolean) =>
  ({ ground, paint: light, curb, metal, brown }: Ramps) =>
    merge([
      box(metal[2], [12, door ? 9 : 6.5, 6], [0, 0, -3]),
      box(ground[4], [12, 0.5, 6.3], [0, door ? 9 : 6.5, -3]),
      // The windows and their posts.
      box(ground[1], [11, 2.8, 0.1], [0, 0.4, 0]),
      ...[-5.5, -2.75, 0, 2.75, 5.5].map((x) =>
        box(metal[1], [0.25, 3.2, 0.2], [x, 0, 0.1])
      ),
      // The canopy and the sign.
      box(door ? curb[1] : ground[3], [12, 0.4, 2], [0, 3.3, 1]),
      box(ground[2], [door ? 9 : 6, 1.5, 0.2], [0, 4.4, 0.1]),
      ...(door ? [-3, -1.8, -0.6, 0.6, 1.8, 3] : [-1.6, -0.6, 0.5, 1.6]).map(
        (x, i) =>
          box(
            door ? light[2] : brown[3],
            [0.7, i % 3 === 1 ? 0.6 : 0.9, 0.1],
            [x, 4.7, 0.25]
          )
      ),
    ]);

const createTree = ({ grass, brown }: Ramps) =>
  merge([
    box(brown[1], [0.4, 2.2, 0.4], [0, 0, 0]),
    ball(grass[1], 1.7, [0, 3.2, 0]),
    ball(grass[2], 1.2, [0.5, 4.2, 0.4]),
    ball(grass[0], 1.2, [-0.8, 2.7, -0.5]),
  ]);

/** A low hedge along X. */
const createHedge = ({ grass, curb }: Ramps) =>
  merge([
    box(curb[1], [6, 0.25, 1.5], [0, 0, 0]),
    box(grass[1], [5.7, 0.9, 1.1], [0, 0.2, 0]),
    box(grass[2], [1.6, 0.2, 0.8], [-1.4, 1.1, 0.1]),
    box(grass[2], [1.1, 0.2, 0.7], [1.7, 1.1, -0.1]),
  ]);

/** A parked car, with all its wheels. */
const createCar = ({ ground, metal, paint: light, brown }: Ramps) =>
  merge([
    ...[-0.8, 0.8].flatMap((x) =>
      [-1.35, 1.35].map((z) => box(ground[0], [0.3, 0.6, 0.6], [x, 0, z]))
    ),
    box(metal[1], [1.8, 0.6, 4.4], [0, 0.3, 0]),
    box(ground[1], [1.6, 0.5, 2.5], [0, 0.9, -0.2], 0.7),
    box(metal[2], [1.55, 0.08, 1.7], [0, 1.4, -0.2]),
    box(light[1], [1.6, 0.14, 0.1], [0, 0.55, 2.2]),
    box(brown[1], [1.6, 0.14, 0.1], [0, 0.55, -2.2]),
  ]);

/** Shopping carts between two rails. */
const createCarts = ({ metal, curb, paint: light }: Ramps) =>
  merge([
    ...[-1, 1].flatMap((x) => [
      box(curb[2], [0.12, 0.12, 5], [x, 0.9, 0]),
      ...[-2.4, 0, 2.4].map((z) => box(curb[1], [0.12, 0.9, 0.12], [x, 0, z])),
    ]),
    ...[-1.6, -0.9, -0.2, 0.5].flatMap((z) => [
      box(metal[2], [1, 0.5, 0.5], [0, 0.45, z]),
      box(light[1], [1, 0.1, 0.12], [0, 1, z - 0.25]),
    ]),
  ]);

const createBin = ({ ground, metal }: Ramps) =>
  merge([
    drum(ground[2], 0.4, 0.9, 0),
    drum(metal[2], 0.44, 0.12, 0.9),
    drum(ground[0], 0.24, 0.02, 1.02),
  ]);

/** A large pile of scrap: plates, blocks and pressed cars. */
const createScrapPile = ({ ground, rust, scrap, navy }: Ramps) => {
  const colors = [rust[1], ground[2], rust[2], ground[3], navy[1], rust[3]];
  return merge([
    paint(new ConeGeometry(6, 5.5, 9).translate(0, 2.75, 0), rust[1]),
    ...Array.from({ length: 34 }, (_, i) => {
      // The golden angle puts the pieces evenly around the pile.
      const angle = i * 2.39996;
      const share = (i + 0.5) / 34;
      const radius = 5.6 * (1 - share);
      return paint(
        new BoxGeometry(
          0.8 + ((i * 7) % 5) * 0.35,
          0.3 + ((i * 3) % 4) * 0.3,
          0.8 + ((i * 11) % 4) * 0.4
        )
          .rotateZ(((i % 5) - 2) * 0.25)
          .rotateY(angle * 1.7)
          .translate(
            Math.cos(angle) * radius,
            share * 5.4 + 0.3,
            Math.sin(angle) * radius
          ),
        i % 11 === 3 ? scrap[1] : pick(colors, i, 1)
      );
    }),
  ]);
};

/** A crane with a magnet. The arm goes to +Z. */
const createCrane = ({ ground, navy, hazard, scrap, ink }: Ramps) =>
  merge([
    box(ink[0], [4.4, 1.2, 5], [0, 0, 0]),
    box(navy[1], [3.4, 2.6, 4], [0, 1.2, -0.6]),
    box(ground[1], [1.4, 1.4, 0.1], [0.8, 2.2, 1.45]),
    box(hazard[0], [3.5, 0.3, 4.1], [0, 1.5, -0.6]),
    box(navy[1], [0.9, 13, 0.9], [0, 3.8, -1]),
    ...[5, 7, 9, 11, 13].map((y) => box(navy[2], [1.1, 0.25, 1.1], [0, y, -1])),
    box(navy[2], [0.7, 0.8, 14], [0, 15.5, 4]),
    ...[0, 2.5, 5, 7.5].map((z) => box(navy[1], [0.9, 0.9, 0.3], [0, 15.4, z])),
    box(ink[0], [1.8, 1.6, 2], [0, 14.6, -3.4]),
    box(ink[0], [0.14, 5, 0.14], [0, 10.6, 10.2]),
    box(scrap[1], [2, 0.6, 2], [0, 10, 10.2]),
    box(hazard[1], [0.4, 0.4, 0.4], [0, 16.8, -1]),
  ]);

/** A press for cars, with a pressed car in it. The front is +Z. */
const createCrusher = ({ navy, ground, hazard, rust, scrap, ink }: Ramps) =>
  merge([
    box(ink[0], [8, 1, 5], [0, 0, 0]),
    ...[-3.6, 3.6].flatMap((x) => [
      box(navy[1], [0.8, 6.5, 4.6], [x, 1, 0]),
      box(scrap[1], [0.3, 5, 0.3], [x * 0.8, 1, 2]),
    ]),
    box(rust[3], [5, 1.4, 3], [0, 1, 0]),
    box(ground[3], [6.2, 1.2, 4.2], [0, 4.4, 0]),
    ...[-2.4, -0.8, 0.8, 2.4].map((x) =>
      box(hazard[0], [0.8, 0.5, 0.1], [x, 4.7, 2.12])
    ),
    box(navy[2], [8, 1, 4.6], [0, 7.5, 0]),
  ]);

/** The shapes that `src/data/arena-props/` can use. The center is on the floor. */
export const PROP_SHAPES = {
  sedan: createSedan,
  van: createVan,
  barrel: createBarrel,
  tires: createTires,
  cone: createCone,
  sign: createSign,
  stand: createStand,
  screen: createScreen,
  floodlight: createFloodlight,
  mall: createMall(false),
  entrance: createMall(true),
  tree: createTree,
  hedge: createHedge,
  car: createCar,
  carts: createCarts,
  bin: createBin,
  scrapPile: createScrapPile,
  crane: createCrane,
  crusher: createCrusher,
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

/** A post for the end of a cable, or for one lamp. */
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
