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
import { DEMOLISHER_GREEN, type TruckTones } from "./truck-tones";

/** The joint of the crane arm on the round base. In model meters, like all values here. */
export const ARM_JOINT: Point = [0, 1.2, -1.25];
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
/** The length of the chain in its geometry. The rig scales it. */
export const CHAIN_LENGTH = 2.8;
const CHAIN_LINKS = 5;
const BASE_RADIUS = 0.5;
/** The trail behind the ball: a quarter of the circle. */
export const TRAIL_PARTS = 8;
const TRAIL_WIDTH = [0.9, 0.3] as const;
const PLATE = { x: 1.12, y: [-0.27, 0.35], z: [2.42, 2.58] } as const;
const STRIPES = 5;
const STRIPE = { pitch: 0.42, width: 0.21, slant: 0.3 } as const;

/** The wide fenders over the wheels: slabs on a part of a circle around `centerY` and `z`, with a black lip outside. */
const FENDER = {
  count: 6,
  radius: 1,
  centerY: -0.5,
  z: 1.7,
  from: 0.3,
  x: [1.0, 1.42],
  lipX: 1.56,
  thickness: 0.12,
  lip: 0.07,
} as const;

/** Turns the X axis of `lathe` up. */
const UPRIGHT = new Matrix4().makeRotationZ(Math.PI / 2);

const greenOf = ({ acid }: Ramps): string => dim(acid[1], DEMOLISHER_GREEN);

/** The steel plate with five diagonal white stripes, a black frame and two scratches. */
const addPlate = (mesh: MeshBuilder, tones: TruckTones, ramps: Ramps): void => {
  const { ink, chrome } = ramps;
  const [bottom, top] = PLATE.y;
  const [rear, front] = PLATE.z;
  mesh.block({
    x: [-PLATE.x, PLATE.x],
    y: [bottom, top],
    z: [rear, front],
    tones: tones.body,
  });
  for (let i = 0; i < STRIPES; i++) {
    const x =
      (i - (STRIPES - 1) / 2) * STRIPE.pitch -
      (STRIPE.width + STRIPE.slant) / 2;
    mesh.block({
      x: [x, x + STRIPE.width],
      topX: [x + STRIPE.slant, x + STRIPE.slant + STRIPE.width],
      y: [bottom + 0.08, top - 0.08],
      z: [front, front + 0.03],
      tones: flat(chrome[1]),
    });
  }
  for (const [low, high] of [
    [bottom - 0.08, bottom + 0.08],
    [top - 0.08, top + 0.08],
  ]) {
    mesh.block({
      x: [-PLATE.x - 0.06, PLATE.x + 0.06],
      y: [low, high],
      z: [rear, front + 0.06],
      tones: flat(ink[0]),
    });
  }
  mesh.mirrored({
    x: [PLATE.x - 0.08, PLATE.x + 0.08],
    y: [bottom, top],
    z: [rear, front + 0.06],
    tones: flat(ink[0]),
  });
  for (const [x, y] of [
    [0.42, 0.1],
    [-0.62, -0.08],
  ]) {
    mesh.block({
      x: [x, x + 0.34],
      y: [y - 0.075, y + 0.075],
      z: [front, front + 0.05],
      tones: flat(chrome[0]),
    });
  }
  // The two arms that hold the plate
  mesh.mirrored({
    x: [0.5, 0.75],
    y: [-0.2, 0.05],
    z: [2.1, rear],
    tones: flat(ink[0]),
  });
};

/** The black grille with three steel bars, the square lamps, and a hood with a scoop and two vents. */
const addNose = (mesh: MeshBuilder, tones: TruckTones, ramps: Ramps): void => {
  const { ink, bone, chrome } = ramps;
  const steel = steelOf(ramps);
  mesh.block({
    x: [-0.96, 0.96],
    y: [0.36, 0.84],
    z: [2.2, 2.38],
    tones: flat(ink[0]),
  });
  for (const y of [0.45, 0.6, 0.75]) {
    mesh.block({
      x: [-0.4, 0.4],
      y: [y - 0.04, y + 0.04],
      z: [2.38, 2.44],
      tones: flat(chrome[0]),
    });
  }
  mesh.mirrored({
    x: [0.485, 0.835],
    y: [0.43, 0.78],
    z: [2.38, 2.45],
    tones: flat(bone[0]),
  });
  mesh.block({
    x: [-0.3, 0.3],
    y: [0.7, 0.94],
    z: [1.25, 1.95],
    topX: [-0.24, 0.24],
    topZ: [1.25, 1.85],
    tones: tones.body,
  });
  mesh.block({
    x: [-0.22, 0.22],
    y: [0.76, 0.91],
    z: [1.88, 1.97],
    tones: flat(ink[0]),
  });
  for (const z of [1.3, 1.6]) {
    mesh.mirrored({
      x: [0.66, 0.84],
      y: [0.7, 0.83],
      z: [z, z + 0.17],
      tones: flat(ink[0]),
    });
  }
  // The winch between the plate and the grille, and two tow hooks on the plate
  mesh.block({
    x: [-0.34, 0.34],
    y: [0.32, 0.52],
    z: [2.44, 2.62],
    tones: [ink[0], steel, chrome[0]],
  });
  mesh.mirrored({
    x: [0.72, 0.9],
    y: [-0.42, -0.2],
    z: [2.5, 2.76],
    tones: flat(chrome[0]),
  });
};

/** The bars over the windows, a sun visor, and a bar with two amber beacons, as on a construction pickup. */
const addCab = (mesh: MeshBuilder, tones: TruckTones, ramps: Ramps): void => {
  const { ink, hazard, chrome } = ramps;
  const black = flat(ink[0]);
  mesh.mirroredTube([0.36, 0.84, 1.18], [0.3, 1.46, 0.6], 0.09, black);
  mesh.mirroredTube([0.98, 0.8, 0.12], [0.8, 1.5, 0.05], 0.09, black);
  mesh.block({
    x: [-0.76, 0.76],
    y: [1.4, 1.52],
    z: [0.5, 0.82],
    topZ: [0.5, 0.74],
    tones: black,
  });
  mesh.block({
    x: [-0.62, 0.62],
    y: [1.5, 1.59],
    z: [-0.02, 0.2],
    tones: black,
  });
  mesh.mirrored({
    x: [0.3, 0.6],
    y: [1.59, 1.76],
    z: [-0.01, 0.19],
    topX: [0.34, 0.56],
    tones: [hazard[0], hazard[0], hazard[1]],
  });
  // The guard between the cab and the crane
  mesh.mirroredTube([0.78, 0.8, -0.82], [0.7, 1.52, -0.82], 0.08, black);
  for (const y of [1.1, 1.48])
    mesh.tube([-0.74, y, -0.82], [0.74, y, -0.82], 0.08, black);
  // The air intake at the right side of the windshield, and the exhaust behind the cab at the left side
  mesh.tube([-1.02, 0.7, 1.05], [-0.95, 1.5, 0.62], 0.085, black);
  mesh.block({
    x: [-1.07, -0.83],
    y: [1.44, 1.66],
    z: [0.52, 0.76],
    tones: black,
  });
  mesh.tube([0.92, 0.6, -0.84], [0.92, 1.62, -0.84], 0.1, tones.chrome);
  mesh.block({
    x: [0.79, 1.05],
    y: [0.92, 1.3],
    z: [-0.97, -0.71],
    tones: [ink[0], steelOf(ramps), chrome[0]],
  });
};

/** Wide green fenders with a black lip over the wheels, and a step below each door. */
const addFenders = (
  mesh: MeshBuilder,
  tones: TruckTones,
  { ink, chrome }: Ramps
): void => {
  const black = flat(ink[0]);
  const { count, radius, centerY, z, from, x, lipX, thickness, lip } = FENDER;
  const step = (Math.PI - 2 * from) / count;
  const half = (radius + thickness) * Math.tan(step / 2);
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const angle = from + step * (i + 0.5);
      const turn = new Matrix4().makeRotationX(Math.PI / 2 - angle);
      turned(mesh, [0, centerY, side * z], turn, () => {
        mesh.mirrored({
          x,
          y: [radius, radius + thickness],
          z: [-half, half],
          tones: tones.body,
        });
        mesh.mirrored({
          x: [x[1], lipX],
          y: [radius - lip, radius + thickness],
          z: [-half, half],
          tones: black,
        });
      });
    }
  }
  mesh.mirrored({
    x: [1.04, 1.34],
    y: [-0.34, -0.22],
    z: [-0.62, 0.62],
    tones: [ink[0], ink[0], chrome[0]],
  });
  for (const z0 of [-0.5, 0.3]) {
    mesh.mirrored({
      x: [1.02, 1.12],
      y: [-0.24, 0],
      z: [z0, z0 + 0.2],
      tones: black,
    });
  }
};

/** The work load of the bed: a steel toolbox, two traffic cones and the edges of the bed. */
const addBedLoad = (mesh: MeshBuilder, ramps: Ramps): void => {
  const { ink, chrome, navy, hazard } = ramps;
  const steel = steelOf(ramps);
  mesh.mirrored({
    x: [0.78, 0.98],
    y: [0.74, 0.92],
    z: [-2.42, -0.95],
    tones: [ink[0], ink[0], navy[0]],
  });
  // The toolbox on the left edge, with a lid and two locks
  mesh.block({
    x: [0.62, 1.04],
    y: [0.86, 1.14],
    z: [-1.95, -1.05],
    tones: [ink[0], steel, steel],
  });
  mesh.block({
    x: [0.58, 1.08],
    y: [1.14, 1.23],
    z: [-1.99, -1.01],
    tones: [ink[0], ink[0], navy[0]],
  });
  for (const z of [-1.8, -1.36]) {
    mesh.block({
      x: [1.04, 1.1],
      y: [0.96, 1.14],
      z: [z, z + 0.16],
      tones: flat(ink[0]),
    });
  }
  // The cones stand on a shelf at the right edge.
  mesh.block({
    x: [-1.06, -0.62],
    y: [0.84, 0.94],
    z: [-1.95, -1.05],
    tones: flat(ink[0]),
  });
  for (const z of [-1.28, -1.72]) {
    turned(mesh, [-0.84, 0, z], UPRIGHT, () => {
      mesh.lathe([
        [0.94, 0.2, hazard[0]],
        [1.1, 0.15, chrome[1]],
        [1.24, 0.11, hazard[0]],
        [1.4, 0.06, hazard[0]],
        [1.4, 0, hazard[0]],
      ]);
    });
  }
};

/** The round base of the crane with its bolts and the cable drum, the ring of the ball and the two folded supports. */
const addCrane = (mesh: MeshBuilder, tones: TruckTones, ramps: Ramps): void => {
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
  // The supports: a black beam, a white leg that is up, and a steel foot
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
    tones: [chrome[0], chrome[1], chrome[1]],
  });
  mesh.mirrored({
    x: [1.0, 1.3],
    y: [0.2, 0.4],
    z: [-2.76, -2.46],
    tones: tones.body,
  });
  mesh.mirrored({
    x: [0.94, 1.36],
    y: [-0.42, -0.3],
    z: [-2.82, -2.4],
    tones: flat(steel),
  });
};

/** The static parts of the construction pickup. The crane arm, the chain and the ball move, so they are in the rig. */
export const addDemolisherBody = (
  mesh: MeshBuilder,
  tones: TruckTones,
  ramps: Ramps
): void => {
  addPlate(mesh, tones, ramps);
  addNose(mesh, tones, ramps);
  addCab(mesh, tones, ramps);
  addFenders(mesh, tones, ramps);
  addBedLoad(mesh, ramps);
  addCrane(mesh, tones, ramps);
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
 * The arm along +Z from its joint: white with two green bands, a hydraulic cylinder below it, a cable drum on its rear
 * end and a wheel for the chain at its tip.
 */
export const createArmGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const { ink, chrome } = ramps;
  const green = greenOf(ramps);
  const steel = steelOf(ramps);
  const part = (from: number, to: number, half: number, tones: Tones) =>
    mesh.block({ x: [-half, half], y: [-half, half], z: [from, to], tones });
  part(-0.25, 0.1, 0.24, flat(ink[0]));
  part(0.1, ARM_LENGTH - 0.15, 0.2, [chrome[0], chrome[1], chrome[1]]);
  part(0.35, 0.65, 0.215, flat(green));
  part(0.9, 1.2, 0.215, flat(green));
  part(ARM_LENGTH - 0.15, ARM_LENGTH + 0.02, 0.23, flat(ink[0]));
  // Black plates on both sides of the joint
  mesh.mirrored({
    x: [0.2, 0.3],
    y: [-0.3, 0.26],
    z: [-0.28, 0.3],
    tones: flat(ink[0]),
  });
  // The cylinder: a thick black part and a thin bright rod
  mesh.tube([0, -0.34, 0.1], [0, -0.32, 0.75], 0.11, flat(steel));
  mesh.tube([0, -0.32, 0.75], [0, -0.22, 1.32], 0.075, flat(chrome[1]));
  // The drum and the wheel have their axles across the arm.
  turned(mesh, [0, 0.3, -0.1], new Matrix4(), () => {
    mesh.lathe([
      [-0.3, 0, ink[0]],
      [-0.3, 0.24, ink[0]],
      [-0.2, 0.24, chrome[0]],
      [-0.2, 0.17, chrome[0]],
      [0.2, 0.17, ink[0]],
      [0.2, 0.24, ink[0]],
      [0.3, 0.24, ink[0]],
      [0.3, 0, ink[0]],
    ]);
  });
  turned(mesh, [0, 0.04, ARM_LENGTH], new Matrix4(), () => {
    mesh.lathe([
      [-0.14, 0, chrome[0]],
      [-0.14, 0.27, steel],
      [0.14, 0.27, chrome[0]],
      [0.14, 0, chrome[0]],
    ]);
  });
  // The cable from the drum to the wheel
  mesh.tube([0, 0.44, -0.1], [0, 0.29, ARM_LENGTH], 0.075, flat(ink[0]));
  return mesh.build();
};

/** Five thick links along +Z. Each link has a quarter turn against the link before it. */
export const createChainGeometry = (
  size: BodySize,
  { chrome }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const pitch = CHAIN_LENGTH / CHAIN_LINKS;
  for (let i = 0; i < CHAIN_LINKS; i++) {
    const [wide, thin] = i % 2 === 0 ? [0.16, 0.09] : [0.09, 0.16];
    mesh.block({
      x: [-wide, wide],
      y: [-thin, thin],
      z: [i * pitch - 0.03, (i + 1) * pitch + 0.03],
      tones: flat(i % 2 === 0 ? chrome[0] : dim(chrome[0], 0.7)),
    });
  }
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
