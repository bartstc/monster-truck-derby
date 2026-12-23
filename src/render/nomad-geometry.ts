import { type BufferGeometry, Matrix4, Quaternion, Vector3 } from "three";

import { flat, steelOf, turned } from "./junkburner-geometry";
import {
  type BodySize,
  createScaledBuilder,
  type MeshBuilder,
  type Point,
  type Section,
  type Tones,
} from "./mesh-builder";
import { dim, type PaintAtlas, type Ramps } from "./paint-map";
import { CANVAS, SAND_DARK, type TruckTones } from "./truck-tones";

/** The size of a spike: how far it stands out of the skin in the power, and its radius. */
const LARGE = { length: 0.62, radius: 0.15 } as const;
const SMALL = { length: 0.45, radius: 0.1 } as const;
/** The part of a spike that stays in the body when the spike is out. */
const SPIKE_ROOT = 0.1;
/** The side skin between the plates, and the outer face of the plates. */
const SKIN_X = 1.02;
const PLATE_X = 1.18;
/** The middle of the two gaps between the three plates. */
const GAP_Z = 0.4;
/** The inner and the outer blade of the front bumper. */
const BLADE_X = [0.42, 0.98] as const;
const PIPE_RADIUS = 0.085;
/** The height of the two pipes along the door, below the spikes. */
const PIPE_LOW = [-0.1, -0.42] as const;

/** The tent goes down from the front to the rear. */
const TENT = { frontZ: -0.6, rearZ: -2.22, frontY: 1.78, rearY: 1.3 } as const;
/** The steel ribs. The canvas hangs a little between them. */
const RIB_Z = [-0.68, -1.41, -2.14] as const;
const STRAP_Z = [-1.05, -1.78] as const;
const FOLD = 0.07;

/** The two flags. Their poles lean to the rear, and the cloth hangs from the tips. */
export const FLAG_POINTS: readonly Point[] = [
  [1.06, 2.62, -2.62],
  [-1.06, 2.62, -2.62],
];
/** Each flag has two parts, so that it can bend. */
export const FLAG_PART = 0.5;

/** The ends of the two pipes on the left side. The right side is a mirror. */
export const NOMAD_PIPE_ENDS: readonly Point[] = [
  [1.32, 1.36, -2.28],
  [1.32, 1, -2.4],
];
/** The pipes go up at this angle over the rear wheels. */
export const NOMAD_FLAME_TURN_RAD = 0.67;

/** The spikes that move together. `out` is their direction, and `points` are on the skin. */
export interface SpikeGroup {
  out: Point;
  length: number;
  radius: number;
  /** How far the tips stand out of the skin without the power. */
  rest: number;
  points: readonly Point[];
}

/** 20 spikes, from the front to the rear, because the light of the power runs in this order. */
export const SPIKE_GROUPS: readonly SpikeGroup[] = [
  {
    ...LARGE,
    out: [0, 0, 1],
    rest: 0.28,
    points: [
      [-0.17, 0.36, 2.37],
      [0.17, 0.36, 2.37],
    ],
  },
  ...[GAP_Z, -GAP_Z].flatMap((z) =>
    [1, -1].map((side) => ({
      ...LARGE,
      out: [side, 0, 0] as const,
      rest: 0.36,
      points: [
        [side * SKIN_X, 0.16, z],
        [side * SKIN_X, 0.56, z],
      ] as const,
    }))
  ),
  // Below the canvas: nothing shows without the power
  ...[1, -1].map((side) => ({
    ...SMALL,
    out: [side * 0.8, 0.6, 0] as const,
    rest: -0.12,
    points: [
      [side * 0.78, 1.42, -0.86],
      [side * 0.76, 1.34, -1.24],
      [side * 0.74, 1.22, -1.6],
      [side * 0.72, 1.12, -1.96],
    ] as const,
  })),
  {
    ...SMALL,
    out: [0, 0, -1],
    rest: 0.1,
    points: [
      [-0.3, 0.6, -2.36],
      [0.3, 0.6, -2.36],
    ],
  },
];

/** Runs `add` with the X axis of `lathe` along `out`, around `center`. */
const along = (
  mesh: MeshBuilder,
  center: Point,
  out: Point,
  add: () => void
): void => {
  const turn = new Quaternion().setFromUnitVectors(
    new Vector3(1, 0, 0),
    new Vector3(...out)
  );
  turned(mesh, center, new Matrix4().makeRotationFromQuaternion(turn), add);
};

/** The outline of the tent at `z`. `grow` moves it out, for the ribs and the straps. */
const tentSection = (z: number, grow = 0): Section => {
  const share = (z - TENT.frontZ) / (TENT.rearZ - TENT.frontZ);
  const top = TENT.frontY + (TENT.rearY - TENT.frontY) * share;
  return {
    z,
    outline: [
      [0.95 + grow, 0.76],
      [0.88 + grow, 0.8 + (top - 0.8) * 0.45],
      [0.55 + grow * 0.7, top - 0.06 + grow * 0.7],
      [0.2, top + grow],
    ],
  };
};

/** The tent canvas with hard folds between the ribs, and the two straps. The rig moves it. */
export const createNomadTentGeometry = (
  size: BodySize,
  { bone, brown, ink }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const light = dim(bone[0], CANVAS);
  const dark = dim(brown[3], SAND_DARK);
  const stops = [
    TENT.frontZ,
    RIB_Z[0],
    STRAP_Z[0],
    RIB_Z[1],
    STRAP_Z[1],
    RIB_Z[2],
    TENT.rearZ,
  ];
  const sections = stops.map((z, i) =>
    tentSection(z, i === 2 || i === 4 ? -FOLD : 0)
  );
  // The two faces of a fold have different tones, so that the folds are hard.
  for (let i = 0; i < sections.length - 1; i++) {
    const front = i % 2 === 0;
    mesh.shell({
      sections: sections.slice(i, i + 2),
      strips: front ? [dark, light, light] : [light, dark, light],
      top: front ? light : dark,
    });
  }
  mesh.cap(sections[0], dark, 1);
  // The open rear is black.
  mesh.cap(sections[sections.length - 1], ink[0], -1);
  for (const z of STRAP_Z) {
    mesh.shell({
      sections: [
        tentSection(z + 0.1, FOLD * 0.4),
        tentSection(z - 0.1, FOLD * 0.4),
      ],
      strips: [brown[0], brown[1], brown[1]],
      top: brown[1],
    });
  }
  return mesh.build();
};

const addRib = (mesh: MeshBuilder, z: number, tones: Tones): void => {
  const { outline } = tentSection(z);
  for (let i = 0; i < outline.length - 1; i++) {
    const [[x0, y0], [x1, y1]] = [outline[i], outline[i + 1]];
    mesh.mirroredTube([x0, y0, z], [x1, y1, z], 0.075, tones);
  }
  const [x, y] = outline[outline.length - 1];
  mesh.tube([-x, y, z], [x, y, z], 0.075, tones);
};

/** The two lamp slits. The glow in the power is a bright copy in front of them. */
const addSlits = (
  mesh: MeshBuilder,
  z: readonly [number, number],
  tones: Tones
): void => {
  for (const side of [1, -1]) {
    turned(
      mesh,
      [side * 0.54, 0.34, 0],
      new Matrix4().makeRotationZ(side * 0.16),
      () => {
        mesh.block({ x: [-0.27, 0.27], y: [-0.075, 0.075], z, tones });
      }
    );
  }
};

/** Four steel blades that point down and forward, the shelves between them, and a chrome grille. */
const addBladeBumper = (mesh: MeshBuilder, ramps: Ramps): void => {
  const { ink, navy, chrome } = ramps;
  const steel = steelOf(ramps);
  for (const x of BLADE_X) {
    const across = [x - 0.09, x + 0.09] as const;
    mesh.mirrored({
      x: across,
      y: [-0.82, 0.36],
      z: [3.08, 3.24],
      topZ: [2.3, 2.6],
      tones: [ink[0], navy[0], navy[0]],
    });
    // The bright edge
    mesh.mirrored({
      x: across,
      y: [-0.82, 0.36],
      z: [3.24, 3.38],
      topZ: [2.6, 2.75],
      tones: flat(steel),
    });
  }
  const shelf: Tones = [ink[0], navy[0], steel];
  mesh.mirrored({
    x: BLADE_X,
    y: [-0.02, 0.13],
    z: [2.3, 2.72],
    tones: shelf,
  });
  mesh.block({
    x: [-BLADE_X[1], BLADE_X[1]],
    y: [-0.44, -0.29],
    z: [2.3, 2.92],
    tones: shelf,
  });
  mesh.block({
    x: [-0.36, 0.36],
    y: [-0.14, 0.2],
    z: [2.3, 2.5],
    tones: flat(steel),
    paint: { front: "front" },
  });
  mesh.block({
    x: [-0.36, 0.36],
    y: [-0.29, -0.13],
    z: [2.3, 2.66],
    tones: [chrome[0], steel, chrome[1]],
  });
};

/** Two pipes on each side: low along the door, and then up over the rear wheel. */
const addPipes = (mesh: MeshBuilder, ramps: Ramps): void => {
  const { ink, navy } = ramps;
  const steel = steelOf(ramps);
  const dark: Tones = [ink[0], navy[1], steel];
  NOMAD_PIPE_ENDS.forEach((end, i) => {
    const [x, endY, endZ] = end;
    const y = PIPE_LOW[i];
    const bendZ = endZ + (endY - y) / Math.tan(NOMAD_FLAME_TURN_RAD);
    mesh.mirroredTube([1.05, y, 0.72], [x, y, 0.5], PIPE_RADIUS, dark);
    mesh.mirroredTube([x, y, 0.5], [x, y, bendZ], PIPE_RADIUS, dark);
    mesh.mirroredTube([x, y, bendZ], end, PIPE_RADIUS, dark);
    // A thicker sleeve near the end
    mesh.mirroredTube(
      [x, endY - 0.44, endZ + 0.44 / Math.tan(NOMAD_FLAME_TURN_RAD)],
      [x, endY - 0.12, endZ + 0.12 / Math.tan(NOMAD_FLAME_TURN_RAD)],
      PIPE_RADIUS + 0.035,
      flat(steel)
    );
  });
};

/** The static parts: the side plates, the blade bumper, the pipes, the flag poles, the hood over the lamps, the roll on the roof and the ribs. */
export const addNomadBody = (
  mesh: MeshBuilder,
  { body }: TruckTones,
  ramps: Ramps
): void => {
  const { ink, navy, bone, brown, hazard } = ramps;
  const iron: Tones = [ink[0], ink[0], navy[0]];
  const steel = steelOf(ramps);
  // The dark gaps, and three plates over them. The outer plates leave room for the wheels.
  mesh.mirrored({
    x: [0.8, SKIN_X],
    y: [-0.12, 0.7],
    z: [-0.72, 0.72],
    tones: flat(ink[0]),
  });
  for (const [z, topZ] of [
    [
      [-0.3, 0.3],
      [-0.3, 0.3],
    ],
    [
      [0.5, 0.82],
      [0.5, 1.1],
    ],
    [
      [-0.82, -0.5],
      [-1.1, -0.5],
    ],
  ] as const) {
    mesh.mirrored({
      x: [0.9, PLATE_X],
      y: [-0.22, 0.74],
      z,
      topX: [0.9, PLATE_X - 0.04],
      topZ,
      tones: [ink[0], navy[0], steel],
    });
  }
  addBladeBumper(mesh, ramps);
  addPipes(mesh, ramps);
  for (const [x, y, z] of FLAG_POINTS) {
    mesh.tube([x * 0.9, 0.55, -2.3], [x, y + 0.1, z], 0.075, iron);
  }
  // The upper mount of the rear shocks
  mesh.block({
    x: [-0.98, 0.98],
    y: [0.46, 0.64],
    z: [-2.6, -2.36],
    tones: iron,
  });
  // The lamp slits in a black mouth, under a heavy hood
  mesh.block({
    x: [-0.86, 0.86],
    y: [0.1, 0.52],
    z: [2.3, 2.38],
    tones: flat(ink[0]),
  });
  addSlits(mesh, [2.3, 2.5], flat(hazard[1]));
  mesh.block({
    x: [-0.88, 0.88],
    y: [0.44, 0.66],
    z: [2.1, 2.5],
    topX: [-0.8, 0.8],
    topZ: [2.1, 2.4],
    topFrontY: 0.6,
    tones: body,
  });
  // The rolled canvas on the front edge of the roof, with two ties
  const canvas = dim(bone[0], CANVAS);
  along(mesh, [0, 1.56, 0.3], [1, 0, 0], () => {
    mesh.lathe([
      [-0.78, 0, brown[1]],
      [-0.78, 0.175, canvas],
      [0.78, 0.175, brown[1]],
      [0.78, 0, brown[1]],
    ]);
    for (const x of [-0.42, 0.42]) {
      mesh.lathe([
        [x - 0.08, 0.17, brown[1]],
        [x - 0.08, 0.2, brown[1]],
        [x + 0.08, 0.2, brown[1]],
        [x + 0.08, 0.17, brown[1]],
      ]);
    }
  });
  for (const z of RIB_Z) addRib(mesh, z, iron);
};

/** The bright lamp slits in the power. */
export const createNomadSlitLightGeometry = (
  size: BodySize,
  { volt }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  addSlits(mesh, [2.48, 2.54], flat(volt[1]));
  return mesh.build();
};

/** Two narrow tail lights. */
export const addNomadTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  mesh.mirrored({ x: [0.42, 0.88], y: [0.26, 0.41], z, tones });
};

/** The spikes of one group, fully out. The rig moves them into the body. */
export const createNomadSpikesGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  { out, points, length, radius }: SpikeGroup
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const steel = steelOf(ramps);
  for (const point of points) {
    along(mesh, point, out, () => {
      mesh.lathe([
        [-SPIKE_ROOT, radius, steel],
        [length - 0.25, radius, ramps.chrome[0]],
        [length, 0, steel],
      ]);
    });
  }
  return mesh.build();
};

/** The light on the tips of one group. */
export const createNomadTipsGeometry = (
  size: BodySize,
  { volt }: Ramps,
  atlas: PaintAtlas,
  { out, points, length, radius }: SpikeGroup
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  for (const point of points) {
    along(mesh, point, out, () => {
      mesh.lathe([
        [length - 0.2, 0, volt[1]],
        [length - 0.2, radius * 0.9, volt[1]],
        [length + 0.03, 0.06, volt[1]],
        [length + 0.03, 0, volt[1]],
      ]);
    });
  }
  return mesh.build();
};

/** One part of a flag, from the pole to the rear. The flag is wide at the top and goes to a point at the bottom. */
export const createNomadFlagGeometry = (
  size: BodySize,
  color: string,
  atlas: PaintAtlas,
  end: boolean
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  // A block can have a slope only at its top, so the flag is upside down.
  turned(mesh, [0, 0, 0], new Matrix4().makeRotationZ(Math.PI), () => {
    mesh.block({
      x: [-0.04, 0.04],
      y: [0, end ? 0.3 : 1],
      z: [-FLAG_PART, 0],
      topFrontY: end ? 1 : 1.7,
      tones: flat(color),
    });
  });
  return mesh.build();
};
