import { type BufferGeometry, Matrix4 } from "three";

import { alongZ, disc, flat, turned } from "./junkburner-geometry";
import {
  type BodySize,
  createScaledBuilder,
  type MeshBuilder,
  type Point,
  type Tones,
} from "./mesh-builder";
import { dim, type PaintAtlas, type Ramps } from "./paint-map";
import { YELLOW } from "./truck-tones";

/** The four round roof lamps, from the left to the right. */
export const HORNET_LAMP_X = [0.63, 0.21, -0.21, -0.63] as const;
const LAMP_Y = 1.48;
const LAMP_Z = 0.3;
/** The two air tanks on the bed. Their front ends are the outlets of the release. In model meters. */
export const HORNET_TANK: Point = [0.56, 0.94, 0];
const TANK_Z = [-1.95, -0.85] as const;
const TANK_RADIUS = 0.26;
export const HORNET_TANK_END = TANK_Z[0];
/** The bands of a tank, from the front to the rear. They show the time that is left. */
export const HORNET_BANDS = [-1.02, -1.4, -1.78] as const;
const FRAME_RADIUS = 0.085;
/** The open end of the left exhaust pipe. The pipe and the boost flame turn up by the angle. */
export const HORNET_EXHAUST: Point = [0.5, 0.16, -3];
export const HORNET_FLAME_TURN_RAD = 0.6;
const PIPE_BEND: Point = [0.5, -0.16, -2.55];

/** The static parts: the tube frame, the spare wheel, the spoiler, the lamp bar and the tanks. */
export const addHornetBody = (mesh: MeshBuilder, ramps: Ramps): void => {
  const { violet, ink, navy, volt, bone } = ramps;
  const dark: Tones = [ink[0], violet[0], violet[1]];
  const yellow = dim(volt[0], YELLOW);
  const pipe: Tones = [violet[1], dim(bone[0], 0.5), dim(bone[0], 0.75)];
  const tube: Tones = [yellow, yellow, dim(volt[1], YELLOW)];

  // The rear spoiler: a low plank between two end plates that stand on the tube frame
  mesh.block({
    x: [-0.88, 0.88],
    y: [1.28, 1.38],
    z: [-2.7, -2.3],
    topFrontY: 1.31,
    tones: tube,
  });
  mesh.mirrored({
    x: [0.84, 0.96],
    y: [0.78, 1.46],
    z: [-2.34, -1.96],
    topZ: [-2.78, -2.3],
    tones: dark,
  });

  // The exhaust pipes bend up.
  mesh.mirroredTube([0.5, -0.1, -2], PIPE_BEND, 0.12, pipe);
  mesh.mirroredTube(PIPE_BEND, HORNET_EXHAUST, 0.14, pipe);

  // The short front spoiler with two end plates, and the tube hoop above it
  mesh.block({
    x: [-1.06, 1.06],
    y: [-0.3, -0.16],
    z: [2.2, 2.82],
    topZ: [2.2, 2.7],
    tones: dark,
  });
  mesh.mirrored({
    x: [1.0, 1.12],
    y: [-0.36, 0.1],
    z: [2.24, 2.8],
    topZ: [2.24, 2.5],
    tones: tube,
  });
  mesh.mirroredTube([0.5, -0.2, 2.62], [0.4, 0.32, 2.48], FRAME_RADIUS, tube);
  mesh.tube([-0.4, 0.32, 2.48], [0.4, 0.32, 2.48], FRAME_RADIUS, tube);

  // The low scoop on the hood
  mesh.block({
    x: [-0.34, 0.34],
    y: [0.6, 0.88],
    z: [1.25, 2],
    topFrontY: 0.68,
    topX: [-0.28, 0.28],
    tones: dark,
  });

  // The tube frame: from the hood over the roof to the tail
  const path: Point[] = [
    [0.84, 0.76, 1.4],
    [0.76, 1.36, 0.3],
    [0.76, 1.4, -0.5],
    [0.84, 1.16, -1.5],
    [0.88, 0.78, -2.3],
  ];
  for (let i = 1; i < path.length; i++) {
    mesh.mirroredTube(path[i - 1], path[i], FRAME_RADIUS, tube);
  }
  for (const [, y, z] of [path[2], path[3]]) {
    mesh.tube([-0.8, y, z], [0.8, y, z], FRAME_RADIUS, tube);
  }

  // One diagonal brace above the bed
  mesh.tube([0.76, 1.4, -0.5], [-0.84, 1.16, -1.5], FRAME_RADIUS, tube);

  // The tanks. The rig adds the bands of light.
  for (const side of [-1, 1]) {
    alongZ(mesh, [side * HORNET_TANK[0], HORNET_TANK[1], 0], () => {
      mesh.lathe([
        [TANK_Z[0] - 0.12, 0, violet[1]],
        [TANK_Z[0], TANK_RADIUS, violet[1]],
        [TANK_Z[1], TANK_RADIUS, violet[0]],
      ]);
    });
  }

  // The spare wheel follows the slope of the rear.
  turned(mesh, [0, 0.9, -1.98], new Matrix4().makeRotationX(0.85), () => {
    alongZ(mesh, [0, 0, 0], () => {
      mesh.lathe([
        [-0.17, 0, yellow],
        [-0.17, 0.16, navy[0]],
        [-0.15, 0.56, ink[0]],
        [0.15, 0.56, ink[0]],
      ]);
    });
  });

  // The lamp bar with four lamps
  mesh.block({
    x: [-0.86, 0.86],
    y: [1.28, 1.38],
    z: [LAMP_Z - 0.12, LAMP_Z + 0.06],
    tones: dark,
  });
  for (const x of HORNET_LAMP_X) {
    alongZ(mesh, [x, LAMP_Y, LAMP_Z], () => {
      mesh.lathe([
        [-0.09, 0, ink[0]],
        [-0.09, 0.19, ink[0]],
        [0.09, 0.19, bone[0]],
        [0.09, 0, bone[0]],
      ]);
    });
  }
};

/** A ring around a tank. Call it in `alongZ`. */
const addBand = (mesh: MeshBuilder, z: number, color: string): void => {
  const radius = TANK_RADIUS + 0.06;
  mesh.lathe([
    [z - 0.12, TANK_RADIUS - 0.02, color],
    [z - 0.12, radius, color],
    [z + 0.12, radius, color],
    [z + 0.12, TANK_RADIUS - 0.02, color],
  ]);
};

/** Two high, narrow lamps. */
export const addHornetTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  mesh.mirrored({ x: [0.7, 0.86], y: [0.22, 0.66], z, tones });
};

/** The light of one roof lamp. */
export const createHornetLampGeometry = (
  size: BodySize,
  { volt, chrome }: Ramps,
  atlas: PaintAtlas,
  index: number
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  disc(
    mesh,
    [HORNET_LAMP_X[index], LAMP_Y, LAMP_Z + 0.03],
    0.2,
    0.09,
    chrome[1],
    volt[1]
  );
  return mesh.build();
};

/** The light of one band on both tanks. */
export const createHornetBandGeometry = (
  size: BodySize,
  { volt }: Ramps,
  atlas: PaintAtlas,
  index: number
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  for (const side of [-1, 1]) {
    alongZ(mesh, [side * HORNET_TANK[0], HORNET_TANK[1], 0], () =>
      addBand(mesh, HORNET_BANDS[index], volt[1])
    );
  }
  return mesh.build();
};

/** The air jets of the release, of 1 m, from z = 0 to the rear. */
export const createHornetJetGeometry = (
  size: BodySize,
  { chrome, bone }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const [x] = HORNET_TANK;
  for (const { from, to, half, color } of [
    { from: 0, to: 0.35, half: 0.13, color: chrome[1] },
    { from: 0.35, to: 0.7, half: 0.22, color: chrome[1] },
    { from: 0.8, to: 1, half: 0.15, color: bone[0] },
  ]) {
    mesh.mirrored({
      x: [x - half, x + half],
      y: [-half, half],
      z: [-to, -from],
      tones: flat(color),
    });
  }
  return mesh.build();
};
