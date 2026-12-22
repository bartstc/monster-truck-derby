import { type BufferGeometry, Matrix4 } from "three";

import { flat, turned } from "./junkburner-geometry";
import {
  type BodySize,
  createScaledBuilder,
  type MeshBuilder,
  type Point,
  type Tones,
} from "./mesh-builder";
import { dim, type PaintAtlas, type Ramps } from "./paint-map";
import { CONCRETE, GUNMETAL, type TruckTones } from "./truck-tones";

/** The side plates in the open position, between the wheels. The rig moves them. In model meters. */
const PLATE = {
  x: [1.18, 1.38],
  y: [-0.42, 0.86],
  z: [0.03, 0.88],
} as const;
/** The three lock lamps of a plate, from the bottom to the top. */
const LAMP_Y = [-0.2, 0.2, 0.6] as const;

/** The center of the vault dial on the bed. The rig turns the dial around the Y axis. */
export const DIAL_CENTER: Point = [0, 1.3, -1.58];

/** Runs `add` with the X axis of `lathe` along the Y axis of the truck, around `center`. */
const upright = (mesh: MeshBuilder, center: Point, add: () => void): void =>
  turned(mesh, center, new Matrix4().makeRotationZ(Math.PI / 2), add);

/** The static parts: split hood slabs, the roof slab, the vault on the bed, and the steel frame of the doors. */
export const addBunkerBody = (
  mesh: MeshBuilder,
  tones: TruckTones,
  ramps: Ramps
): void => {
  const { navy, ink, chrome } = ramps;
  const metal = dim(chrome[0], GUNMETAL);
  const steel: Tones = [navy[0], metal, metal];
  // Two hood slabs with a dark channel between them. The core lamps of the rig are in the channel.
  mesh.block({
    x: [-0.9, 0.9],
    y: [0.62, 0.8],
    z: [1.12, 2.2],
    tones: flat(ink[0]),
  });
  mesh.mirrored({
    x: [0.24, 1.04],
    y: [0.74, 1.08],
    z: [1.12, 2.34],
    topX: [0.3, 0.84],
    topZ: [1.16, 2.02],
    topFrontY: 0.94,
    tones: tones.body,
  });
  // The roof: a steel plate between two concrete beams that reach over the windshield
  mesh.block({
    x: [-0.6, 0.6],
    y: [1.44, 1.6],
    z: [-0.74, 0.56],
    tones: steel,
  });
  mesh.mirrored({
    x: [0.5, 0.98],
    y: [1.42, 1.76],
    z: [-0.84, 0.84],
    topX: [0.56, 0.84],
    topZ: [-0.76, 0.42],
    tones: tones.body,
  });
  // The vault: a dark steel box with four concrete corner posts and a round seat for the dial
  mesh.block({
    x: [-0.94, 0.94],
    y: [0.66, 1.2],
    z: [-2.36, -0.82],
    topX: [-0.84, 0.84],
    tones: steel,
  });
  for (const [z, topZ] of [
    [
      [-1.2, -0.8],
      [-1.12, -0.86],
    ],
    [
      [-2.46, -2.04],
      [-2.38, -2.14],
    ],
  ] as const) {
    mesh.mirrored({
      x: [0.68, 1.08],
      y: [0.6, 1.5],
      z,
      topX: [0.7, 0.92],
      topZ,
      tones: tones.body,
    });
  }
  upright(mesh, [0, 1.18, DIAL_CENTER[2]], () => {
    mesh.lathe([
      [0, 0.76, ink[0]],
      [0.1, 0.72, ink[0]],
      [0.1, 0, ink[0]],
    ]);
  });
  // The steel doors behind the plates, and the rails of the plates
  mesh.mirrored({
    x: [0.98, 1.14],
    y: [-0.2, 0.72],
    z: [-0.84, 0.84],
    tones: steel,
  });
  for (const y of [-0.12, 0.5]) {
    mesh.mirrored({
      x: [1.12, 1.24],
      y: [y, y + 0.12],
      z: [-0.86, 0.86],
      tones: flat(ink[0]),
    });
  }
};

/** The vault dial around its own center: a thick steel ring, three spokes and a hub. */
export const createBunkerDialGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { chrome, navy, ink } = ramps;
  const metal = dim(chrome[0], GUNMETAL);
  const concrete = dim(chrome[0], CONCRETE);
  const mesh = createScaledBuilder(atlas, size);
  upright(mesh, [0, 0, 0], () => {
    mesh.lathe([
      [0, 0.68, metal],
      [0.16, 0.64, concrete],
      [0.16, 0.5, ink[0]],
      [0.02, 0.46, ink[0]],
    ]);
  });
  for (let i = 0; i < 3; i++) {
    const turn = new Matrix4().makeRotationY((i * Math.PI * 2) / 3);
    turned(mesh, [0, 0, 0], turn, () => {
      mesh.block({
        x: [-0.09, 0.09],
        y: [0.02, 0.26],
        z: [0, 0.6],
        tones: [navy[0], metal, concrete],
      });
    });
  }
  mesh.block({
    x: [-0.17, 0.17],
    y: [0.02, 0.34],
    z: [-0.17, 0.17],
    tones: [navy[0], metal, concrete],
  });
  return mesh.build();
};

/** The amber ring in the dial. It lies below the spokes. */
export const createBunkerDialGlowGeometry = (
  size: BodySize,
  { hazard }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  upright(mesh, [0, 0, 0], () => {
    mesh.lathe([
      [0.1, 0.5, hazard[1]],
      [0.1, 0.26, hazard[1]],
    ]);
  });
  return mesh.build();
};

/** The amber core lamps in the channel of the hood. */
export const createBunkerCoreGeometry = (
  size: BodySize,
  { hazard }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  for (const z of [1.2, 1.54, 1.88]) {
    mesh.block({
      x: [-0.15, 0.15],
      y: [0.78, 0.88],
      z: [z, z + 0.22],
      tones: flat(hazard[1]),
    });
  }
  return mesh.build();
};

/** The four lock bolts of the vault. The rig makes them longer when Brace locks. */
export const createBunkerBoltsGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { chrome, navy } = ramps;
  const mesh = createScaledBuilder(atlas, size);
  for (const z of [-1.44, -1.94]) {
    mesh.mirrored({
      x: [0.6, 1],
      y: [0.8, 1.06],
      z: [z, z + 0.26],
      tones: [navy[0], dim(chrome[0], CONCRETE), dim(chrome[0], CONCRETE)],
    });
  }
  return mesh.build();
};

/** Two wide, low bars. */
export const addBunkerTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  mesh.mirrored({ x: [0.44, 0.88], y: [0.5, 0.64], z, tones });
};

/** The left and the right plate of one axle. `end` is 1 for the front and -1 for the rear. */
export const createBunkerPlatesGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  end: 1 | -1
): BufferGeometry => {
  const { chrome, navy, ink } = ramps;
  const metal = dim(chrome[0], GUNMETAL);
  const mesh = createScaledBuilder(atlas, size);
  const along = (from: number, to: number): [number, number] =>
    end > 0 ? [from, to] : [-to, -from];
  mesh.mirrored({
    x: PLATE.x,
    y: PLATE.y,
    z: along(...PLATE.z),
    topX: [PLATE.x[0], PLATE.x[1] - 0.08],
    tones: [navy[0], metal, dim(chrome[0], CONCRETE)],
  });
  // A face with hazard stripes and a steel edge around it
  mesh.mirrored({
    x: [PLATE.x[1] - 0.06, PLATE.x[1] + 0.05],
    y: [PLATE.y[0] + 0.14, PLATE.y[1] - 0.2],
    z: along(PLATE.z[0] + 0.24, PLATE.z[1] - 0.1),
    tones: flat(dim(chrome[0], CONCRETE)),
    paint: { left: "plate", right: "plate" },
  });
  // The arms to the rails. They show when the plate is out.
  for (const y of [-0.12, 0.5]) {
    mesh.mirrored({
      x: [0.5, PLATE.x[0]],
      y: [y, y + 0.12],
      z: along(0.05, 0.2),
      tones: flat(ink[0]),
    });
  }
  return mesh.build();
};

/** The lock lamps on the inner edge of the plates. With `grow` they cover the full plate edge: the flash of a block. */
export const createBunkerLampsGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  end: 1 | -1,
  flash: boolean
): BufferGeometry => {
  const { bone, hazard } = ramps;
  const mesh = createScaledBuilder(atlas, size);
  const z = (from: number, to: number): [number, number] =>
    end > 0 ? [from, to] : [-to, -from];
  if (flash) {
    mesh.mirrored({
      x: [PLATE.x[0] - 0.02, PLATE.x[1] + 0.09],
      y: [PLATE.y[0] - 0.03, PLATE.y[1] + 0.03],
      z: z(PLATE.z[0] - 0.02, PLATE.z[1] + 0.03),
      tones: flat(bone[0]),
    });
    return mesh.build();
  }
  for (const y of LAMP_Y) {
    mesh.mirrored({
      x: [PLATE.x[1] - 0.04, PLATE.x[1] + 0.07],
      y: [y - 0.08, y + 0.08],
      z: z(PLATE.z[0] + 0.03, PLATE.z[0] + 0.19),
      tones: [hazard[0], hazard[1], hazard[1]],
    });
  }
  return mesh.build();
};

/** The heavy wedge in front of the nose. It goes up in Brace. */
export const createBunkerRamGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { chrome, navy, ink } = ramps;
  const metal = dim(chrome[0], GUNMETAL);
  const mesh = createScaledBuilder(atlas, size);
  mesh.block({
    x: [-1.24, 1.24],
    y: [-0.46, 0.42],
    z: [2.38, 2.94],
    topZ: [2.38, 2.6],
    tones: [navy[0], metal, dim(chrome[0], CONCRETE)],
    paint: { front: "ram" },
  });
  // The heavy end posts
  mesh.mirrored({
    x: [1.06, 1.38],
    y: [-0.52, 0.56],
    z: [2.3, 3],
    topZ: [2.34, 2.66],
    tones: [navy[0], metal, dim(chrome[0], CONCRETE)],
  });
  mesh.mirroredTube([0.6, -0.2, 2.0], [0.6, -0.2, 2.42], 0.12, flat(ink[0]));
  return mesh.build();
};
