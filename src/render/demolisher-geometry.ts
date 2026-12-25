import { type BufferGeometry, Matrix4, Quaternion, Vector3 } from "three";

import { flat, steelOf, turned } from "./junkburner-geometry";
import {
  type BodySize,
  createScaledBuilder,
  type MeshBuilder,
  type Point,
  type Tones,
} from "./mesh-builder";
import { dim, type PaintAtlas, type Ramps } from "./paint-map";
import { type TruckTones } from "./truck-tones";

/** The joint of the crane arm on the round base. In model meters, like all values here. */
export const ARM_JOINT: Point = [0, 1.2, -1.25];
/** From the joint to the wheel of the rope, while the boom is in the arm. */
export const ARM_LENGTH = 1.6;
/** The center of the ball while it lies in its ring. */
export const BALL_REST: Point = [0, 1.36, -2.25];
export const BALL_RADIUS = 0.55;
/** The circles of spikes on the ball: the place on the axis, the number of spikes, and the shift of the first one. */
const SPIKES = [
  [-BALL_RADIUS, 1, 0],
  [-0.34, 5, 0.5],
  [0, 6, 0.5],
  [0.34, 5, 0],
  [BALL_RADIUS, 1, 0],
] as const;
const SPIKE = { length: 0.24, half: 0.11 } as const;
/** Half of the thickness of the rope. A thinner rope has gaps at 480×270. */
const ROPE_HALF = 0.045;
/** The arm: half of its width, half of the thickness of a bar, and the number of diagonal bars on a side. */
const LATTICE = { half: 0.19, bar: 0.04, bays: 4 } as const;
const BASE_RADIUS = 0.5;
/** The trail behind the ball: a quarter of the circle. */
export const TRAIL_PARTS = 8;
const TRAIL_WIDTH = [0.5, 0.15] as const;
/** The side view of the dozer blade, from the lower edge to the top: y, z of the rear and z of the front. */
const BLADE = [
  [-0.62, 2.72, 2.96],
  [-0.4, 2.64, 2.8],
  [-0.08, 2.6, 2.74],
  [0.22, 2.64, 2.8],
  [0.42, 2.74, 2.92],
] as const;
const BLADE_X = 1.5;
const TEETH = 6;
const STRIPES = 6;
const STRIPE = { pitch: 0.48, width: 0.24, slant: 0.2 } as const;

/**
 * The angular fenders over the wheels: the corners of the plates as the distance from the wheel to the end of the
 * truck, and y. The plate at the end is short, so that the blade has space.
 */
const FENDER = {
  corners: [
    [-1.02, -0.12],
    [-0.62, 0.58],
    [0.58, 0.58],
    [0.88, 0.1],
  ],
  z: 1.7,
  x: [0.95, 1.46],
  lipX: 1.58,
  thickness: 0.12,
} as const;

/** Turns the X axis of `lathe` up. */
const UPRIGHT = new Matrix4().makeRotationZ(Math.PI / 2);

/** The share of the light `hazard` for a worn paint without neon light. */
const AMBER = 0.7;

/** The amber of the hazard stripes and the bands of the arm. */
const amberOf = ({ hazard }: Ramps): string => dim(hazard[1], AMBER);

/** The curved dozer blade with a striped upper part, a bare steel lower part, teeth and two push arms. */
const addBlade = (mesh: MeshBuilder, ramps: Ramps): void => {
  const { ink, chrome } = ramps;
  const steel = steelOf(ramps);
  const black = flat(ink[0]);
  for (let i = 0; i < BLADE.length - 1; i++) {
    const [y, rear, front] = BLADE[i];
    const [topY, topRear, topFront] = BLADE[i + 1];
    const upper = i >= 2;
    const slab = {
      y: [y, topY],
      z: [rear, front],
      topZ: [topRear, topFront],
    } as const;
    mesh.block({
      ...slab,
      x: [-BLADE_X, BLADE_X],
      tones: upper ? black : [ink[0], steel, chrome[0]],
    });
    // The end plates stand in front of the blade and make its outline heavy.
    mesh.mirrored({
      x: [BLADE_X, BLADE_X + 0.1],
      y: [y, topY],
      z: [rear, 2.98],
      topZ: [topRear, 2.98],
      tones: [ink[0], ink[0], steel],
    });
    if (!upper) continue;
    const shift = (i - 2) * STRIPE.slant;
    for (let n = 0; n < STRIPES; n++) {
      // The paint is gone from the lower part of one stripe.
      if (i === 2 && n === 4) continue;
      const x =
        (n - (STRIPES - 1) / 2) * STRIPE.pitch -
        STRIPE.width / 2 -
        STRIPE.slant +
        shift;
      mesh.block({
        x: [x, x + STRIPE.width],
        topX: [x + STRIPE.slant, x + STRIPE.slant + STRIPE.width],
        y: [y, topY],
        z: [front, front + 0.03],
        topZ: [topFront, topFront + 0.03],
        tones: flat(amberOf(ramps)),
      });
    }
  }
  const [topY, topRear, topFront] = BLADE[BLADE.length - 1];
  mesh.block({
    x: [-BLADE_X - 0.1, BLADE_X + 0.1],
    y: [topY, topY + 0.09],
    z: [topRear, topFront + 0.06],
    tones: [ink[0], steel, chrome[0]],
  });
  const [low, , edge] = BLADE[0];
  for (let i = 0; i < TEETH; i++) {
    const x = ((i + 0.5) / TEETH - 0.5) * 2 * BLADE_X;
    mesh.block({
      x: [x - 0.09, x + 0.09],
      y: [low - 0.06, low + 0.14],
      z: [edge - 0.12, edge + 0.24],
      topZ: [edge - 0.12, edge + 0.04],
      tones: [ink[0], chrome[0], chrome[1]],
    });
  }
  mesh.mirroredTube([0.6, 0.05, 2.1], [0.6, -0.1, 2.64], 0.12, black);
  mesh.mirroredTube(
    [0.38, 0.28, 2.2],
    [0.38, 0.2, 2.68],
    0.07,
    flat(chrome[0])
  );
};

/** The black grille, narrow lamps below a heavy brow, and a hood with a large scoop. */
const addNose = (mesh: MeshBuilder, ramps: Ramps): void => {
  const { ink, bone, chrome } = ramps;
  const steel = steelOf(ramps);
  const black = flat(ink[0]);
  mesh.block({
    x: [-0.96, 0.96],
    y: [0.3, 0.78],
    z: [2.2, 2.38],
    tones: black,
  });
  for (const x of [-0.27, -0.09, 0.09, 0.27]) {
    mesh.block({
      x: [x - 0.045, x + 0.045],
      y: [0.4, 0.72],
      z: [2.38, 2.44],
      tones: flat(steel),
    });
  }
  // The inner end of each lamp is lower, so that the face looks angry.
  mesh.mirroredTube([0.44, 0.55, 2.5], [0.92, 0.69, 2.46], 0.07, flat(bone[0]));
  mesh.mirroredTube([0.02, 0.76, 2.36], [1.02, 0.9, 2.3], 0.11, [
    ink[0],
    ink[0],
    steel,
  ]);
  mesh.block({
    x: [-0.36, 0.36],
    y: [0.7, 1.02],
    z: [1.2, 1.98],
    topX: [-0.28, 0.28],
    topZ: [1.2, 1.88],
    tones: [ink[0], ink[0], steel],
  });
  mesh.block({
    x: [-0.25, 0.25],
    y: [0.8, 0.95],
    z: [1.9, 2.0],
    tones: flat(chrome[0]),
  });
};

/** The roll cage around the cab, the mesh on the windshield, two amber beacons and two vertical exhaust pipes. */
const addCab = (mesh: MeshBuilder, ramps: Ramps): void => {
  const { ink, hazard, chrome } = ramps;
  const steel = steelOf(ramps);
  const cage = [ink[0], ink[0], steel] as const;
  mesh.mirroredTube([0.9, 0.74, 1.36], [0.76, 1.6, 0.62], 0.1, cage);
  mesh.mirroredTube([0.76, 1.6, 0.68], [0.76, 1.6, -0.72], 0.1, cage);
  mesh.mirroredTube([0.76, 1.6, -0.66], [0.9, 0.7, -0.8], 0.1, cage);
  mesh.mirroredTube([0.98, 0.76, 0.1], [0.8, 1.6, 0.02], 0.08, cage);
  for (const z of [0.64, -0.68])
    mesh.tube([-0.8, 1.6, z], [0.8, 1.6, z], 0.1, cage);
  // The mesh on the windshield
  mesh.mirroredTube([0.24, 0.84, 1.22], [0.22, 1.54, 0.66], 0.045, flat(steel));
  for (const [y, z] of [
    [1.06, 1.05],
    [1.3, 0.85],
  ])
    mesh.tube([-0.8, y, z], [0.8, y, z], 0.045, flat(steel));
  // The guard between the cab and the crane
  mesh.tube([-0.82, 1.14, -0.78], [0.82, 1.14, -0.78], 0.08, cage);
  mesh.block({
    x: [-0.66, 0.66],
    y: [1.5, 1.62],
    z: [-0.04, 0.22],
    tones: flat(ink[0]),
  });
  mesh.mirrored({
    x: [0.28, 0.6],
    y: [1.62, 1.8],
    z: [-0.01, 0.19],
    topX: [0.33, 0.55],
    tones: [hazard[0], hazard[0], hazard[1]],
  });
  // The pipes, with a heat shield and a black end
  for (const side of [-1, 1]) {
    turned(mesh, [side * 1.0, 0, -0.98], UPRIGHT, () => {
      mesh.lathe([
        [0.5, 0.17, ink[0]],
        [0.72, 0.17, steel],
        [1.2, 0.17, ink[0]],
        [1.2, 0.13, chrome[0]],
        [1.52, 0.13, ink[0]],
        [1.52, 0.17, ink[0]],
        [1.7, 0.17, ink[0]],
        [1.7, 0, ink[0]],
      ]);
    });
  }
};

/** Angular fenders from three flat plates with a steel edge and large bolts, and a step below each door. */
const addFenders = (
  mesh: MeshBuilder,
  tones: TruckTones,
  ramps: Ramps
): void => {
  const { ink, chrome } = ramps;
  const steel = steelOf(ramps);
  const { corners, z, x, lipX, thickness } = FENDER;
  for (const side of [-1, 1]) {
    for (let i = 0; i < corners.length - 1; i++) {
      const [from, fromY] = corners[i];
      const [to, toY] = corners[i + 1];
      const [along, up] = [to - from, toY - fromY];
      const half = Math.hypot(along, up) / 2;
      const center: Point = [
        0,
        (fromY + toY) / 2,
        side * (z + (from + to) / 2),
      ];
      const turn = new Matrix4().makeRotationX(-side * Math.atan2(up, along));
      turned(mesh, center, turn, () => {
        mesh.mirrored({
          x,
          y: [0, thickness],
          z: [-half - 0.03, half + 0.03],
          tones: tones.body,
        });
        mesh.mirrored({
          x: [x[1], lipX],
          y: [-0.1, thickness + 0.02],
          z: [-half - 0.03, half + 0.03],
          tones: [ink[0], ink[0], steel],
        });
        for (const bolt of i === 1 ? [-0.4, 0.4] : [0]) {
          mesh.mirrored({
            x: [1.22, 1.37],
            y: [thickness, thickness + 0.06],
            z: [bolt - 0.075, bolt + 0.075],
            tones: [ink[0], ink[0], chrome[0]],
          });
        }
      });
    }
  }
  mesh.mirrored({
    x: [1.0, 1.34],
    y: [-0.36, -0.2],
    z: [-0.66, 0.66],
    tones: [ink[0], ink[0], steel],
  });
  for (const z0 of [-0.5, 0.3]) {
    mesh.mirrored({
      x: [0.98, 1.1],
      y: [-0.22, 0],
      z: [z0, z0 + 0.2],
      tones: flat(ink[0]),
    });
  }
};

/** The steel edges of the empty bed. */
const addBedEdges = (mesh: MeshBuilder, ramps: Ramps): void => {
  const { ink } = ramps;
  mesh.mirrored({
    x: [0.78, 0.98],
    y: [0.74, 0.92],
    z: [-2.42, -1.18],
    tones: [ink[0], ink[0], steelOf(ramps)],
  });
};

/** The round base of the crane with its bolts and the ring of the ball and the two folded supports. */
const addCrane = (mesh: MeshBuilder, ramps: Ramps): void => {
  const { ink, chrome } = ramps;
  const steel = steelOf(ramps);
  const [x, y, z] = ARM_JOINT;
  turned(mesh, [x, 0, z], UPRIGHT, () => {
    mesh.lathe([
      [0.4, BASE_RADIUS + 0.08, ink[0]],
      [0.7, BASE_RADIUS + 0.08, steel],
      [0.7, BASE_RADIUS - 0.08, ink[0]],
      [0.92, BASE_RADIUS - 0.08, steel],
      [y - 0.06, BASE_RADIUS - 0.14, ink[0]],
      [y - 0.06, 0, ink[0]],
    ]);
  });
  // The steel ring, with a shelf below it
  mesh.block({
    x: [-0.45, 0.45],
    y: [0.62, 0.8],
    z: [-2.7, -1.8],
    tones: flat(ink[0]),
  });
  turned(mesh, [0, 0, BALL_REST[2]], UPRIGHT, () => {
    mesh.lathe([
      [0.78, 0.6, steel],
      [1.02, 0.6, steel],
      [1.02, 0.42, ink[0]],
      [0.8, 0.36, ink[0]],
      [0.8, 0, ink[0]],
    ]);
  });
  // The supports: a black beam, a steel leg that is up, and an amber band
  mesh.block({
    x: [-1.2, 1.2],
    y: [-0.06, 0.14],
    z: [-2.68, -2.4],
    tones: flat(ink[0]),
  });
  mesh.mirrored({
    x: [1.02, 1.28],
    y: [-0.3, 0.72],
    z: [-2.74, -2.48],
    tones: [ink[0], steel, chrome[0]],
  });
  mesh.mirrored({
    x: [1.0, 1.3],
    y: [0.3, 0.5],
    z: [-2.76, -2.46],
    tones: flat(amberOf(ramps)),
  });
  mesh.mirrored({
    x: [0.94, 1.36],
    y: [-0.42, -0.3],
    z: [-2.82, -2.4],
    tones: flat(steel),
  });
};

/** The static parts of the construction pickup. The crane arm, the rope and the ball move, so they are in the rig. */
export const addDemolisherBody = (
  mesh: MeshBuilder,
  tones: TruckTones,
  ramps: Ramps
): void => {
  addBlade(mesh, ramps);
  addNose(mesh, ramps);
  addCab(mesh, ramps);
  addFenders(mesh, tones, ramps);
  addBedEdges(mesh, ramps);
  addCrane(mesh, ramps);
};

/** Two square blocks. */
export const addDemolisherTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  mesh.mirrored({ x: [0.52, 0.86], y: [0.3, 0.58], z, tones });
};

/**
 * The fixed part of the arm along +Z from its joint: an open steel lattice, a hydraulic cylinder below it and a rope
 * drum on its rear end. The boom slides in it.
 */
export const createArmGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const { ink, chrome } = ramps;
  const steel = steelOf(ramps);
  const { half, bar, bays } = LATTICE;
  const part = (from: number, to: number, size: number, tones: Tones) =>
    mesh.block({ x: [-size, size], y: [-size, size], z: [from, to], tones });
  part(-0.25, 0.1, half, flat(ink[0]));
  const [start, end] = [0.05, ARM_LENGTH - 0.25];
  const rail: Tones = [steel, chrome[0], chrome[1]];
  for (const y of [-half, half])
    mesh.mirroredTube([half, y, start], [half, y, end], bar, rail);
  for (let i = 0; i < bays; i++) {
    const [z0, z1] = [i, i + 1].map((n) => start + ((end - start) * n) / bays);
    const from = i % 2 === 0 ? -half : half;
    mesh.mirroredTube([half, from, z0], [half, -from, z1], bar, rail);
    mesh.tube([from, half, z0], [-from, half, z1], bar, rail);
  }
  part(end - 0.08, end + 0.04, half + 0.05, flat(amberOf(ramps)));
  // Black plates on both sides of the joint
  mesh.mirrored({
    x: [half + 0.04, half + 0.12],
    y: [-0.28, 0.26],
    z: [-0.26, 0.26],
    tones: flat(ink[0]),
  });
  // The cylinder: a thick part and a thin bright rod
  mesh.tube([0, -0.33, 0.1], [0, -0.32, 0.7], 0.08, flat(steel));
  mesh.tube([0, -0.32, 0.7], [0, -0.24, 1.2], 0.05, flat(chrome[1]));
  turned(mesh, [0, 0.3, -0.1], new Matrix4(), () => {
    mesh.lathe([
      [-0.24, 0, ink[0]],
      [-0.24, 0.19, ink[0]],
      [-0.16, 0.19, chrome[0]],
      [-0.16, 0.13, chrome[0]],
      [0.16, 0.13, ink[0]],
      [0.16, 0.19, ink[0]],
      [0.24, 0.19, ink[0]],
      [0.24, 0, ink[0]],
    ]);
  });
  return mesh.build();
};

/** The narrow boom that slides out of the arm, along +Z, with the wheel for the rope at its tip. */
export const createBoomGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const { ink, chrome } = ramps;
  const steel = steelOf(ramps);
  mesh.block({
    x: [-0.1, 0.1],
    y: [-0.1, 0.1],
    // The rear end stays in the arm at the full extension.
    z: [-0.2, ARM_LENGTH - 0.12],
    tones: [ink[0], steel, chrome[0]],
  });
  mesh.mirrored({
    x: [0.08, 0.14],
    y: [-0.12, 0.12],
    z: [ARM_LENGTH - 0.2, ARM_LENGTH + 0.08],
    tones: flat(ink[0]),
  });
  turned(mesh, [0, 0, ARM_LENGTH], new Matrix4(), () => {
    mesh.lathe([
      [-0.08, 0, chrome[0]],
      [-0.08, 0.18, steel],
      [0.08, 0.18, chrome[0]],
      [0.08, 0, chrome[0]],
    ]);
  });
  return mesh.build();
};

/** The steel rope: a thin bar of 1 m along +Z. The rig stretches it. */
export const createRopeGeometry = (
  size: BodySize,
  { ink, chrome }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  mesh.transform.identity();
  mesh.block({
    x: [-ROPE_HALF, ROPE_HALF],
    y: [-ROPE_HALF, ROPE_HALF],
    z: [0, 1],
    tones: [ink[0], chrome[0], chrome[0]],
  });
  return mesh.build();
};

/** The black ball with a white ring, one gray scratch and steel spikes on all sides. */
export const createBallGeometry = (
  size: BodySize,
  { ink, navy, chrome }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const profile: [number, number, string][] = [];
  const at = (x: number, color: string, grow = 0) =>
    profile.push([
      x,
      Math.sqrt(Math.max(0, BALL_RADIUS ** 2 - x * x)) + grow,
      color,
    ]);
  for (const x of [-BALL_RADIUS, -0.46, -0.3]) at(x, ink[0]);
  at(-0.125, chrome[1]);
  at(-0.125, chrome[1], 0.03);
  at(0.125, chrome[1], 0.03);
  at(0.125, ink[0]);
  for (const x of [0.3, 0.46, BALL_RADIUS]) at(x, navy[0]);
  mesh.lathe(profile);
  mesh.block({
    x: [0.2, 0.5],
    y: [0.32, 0.45],
    z: [-0.08, 0.08],
    tones: flat(chrome[0]),
  });
  // The spikes. They do not change the reach of the ball in the sim.
  for (const [x, count, shift] of SPIKES) {
    const reach = Math.sqrt(BALL_RADIUS ** 2 - x * x);
    for (let i = 0; i < count; i++) {
      const angle = ((i + shift) / count) * Math.PI * 2;
      const out = new Vector3(
        x,
        Math.cos(angle) * reach,
        Math.sin(angle) * reach
      ).normalize();
      const turn = new Matrix4().makeRotationFromQuaternion(
        new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), out)
      );
      turned(mesh, [0, 0, 0], turn, () => {
        mesh.block({
          x: [-SPIKE.half, SPIKE.half],
          y: [BALL_RADIUS - 0.06, BALL_RADIUS + SPIKE.length],
          z: [-SPIKE.half, SPIKE.half],
          topX: [-0.03, 0.03],
          topZ: [-0.03, 0.03],
          tones: flat(chrome[0]),
        });
      });
    }
  }
  return mesh.build();
};

/**
 * A flat arc of blocks behind the ball, from light steel to black. The ball is at `radius` on +Z and flies to -X.
 * The first block is at the ball, and all blocks have the same number of vertices, so the draw range can cut the tail.
 */
export const createTrailGeometry = (
  size: BodySize,
  { chrome, navy, ink }: Ramps,
  atlas: PaintAtlas,
  radius: number
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const colors = [chrome[1], chrome[1], chrome[0], navy[2], ink[0]];
  const step = Math.PI / 2 / TRAIL_PARTS;
  const half = radius * Math.tan(step / 2);
  for (let i = 0; i < TRAIL_PARTS; i++) {
    const share = i / (TRAIL_PARTS - 1);
    const width = TRAIL_WIDTH[0] + (TRAIL_WIDTH[1] - TRAIL_WIDTH[0]) * share;
    const turn = new Matrix4().makeRotationY((i + 0.5) * step);
    turned(mesh, [0, 0, 0], turn, () => {
      mesh.block({
        x: [-half, half],
        y: [-0.08, 0.08],
        z: [radius - width / 2, radius + width / 2],
        tones: flat(colors[Math.round(share * (colors.length - 1))]),
      });
    });
  }
  return mesh.build();
};
