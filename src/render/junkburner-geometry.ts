import { type BufferGeometry, Matrix4 } from "three";

import {
  type BodySize,
  createScaledBuilder,
  type MeshBuilder,
  type Point,
  type Tones,
} from "./mesh-builder";
import { dim, type PaintAtlas, type Ramps } from "./paint-map";
import { type TruckTones } from "./truck-tones";

/** The center of the jet engine. The engine lies along Z, and its parts turn around this point. In model meters. */
export const JET_CENTER: Point = [0, 1.1, 0];
/** The end of the nozzle and the front of the intake. */
export const NOZZLE_Z = -3.05;
export const INTAKE_Z = -0.72;
/** The nozzle becomes wider to its end. The radius is at the end. */
const NOZZLE_RADIUS = 0.54;
const FLARE_RAD = 0.24;
const PLATE_COUNT = 6;
const BLADE_COUNT = 5;
/** The colors of the hot nozzle in the charge, from cold to hot. */
export const JUNKBURNER_HEAT_STEPS = 3;

export const flat = (color: string): Tones => [color, color, color];

/**
 * AIDEV-NOTE: Bright light changes `chrome` to white and `navy` to violet in the palette pass. This steel between them
 * stays gray-blue.
 */
export const steelOf = ({ chrome }: Ramps): string => dim(chrome[0], 0.55);

/** Runs `add` with the X axis of `lathe` along the Z axis of the truck, around `center`. */
export const alongZ = (
  mesh: MeshBuilder,
  center: Point,
  add: () => void
): void => {
  const outer = mesh.transform.clone();
  mesh.transform
    .multiply(new Matrix4().makeTranslation(...center))
    .multiply(new Matrix4().makeRotationY(-Math.PI / 2));
  add();
  mesh.transform.copy(outer);
};

/** Runs `add` with a turn around an axis through `center`. */
export const turned = (
  mesh: MeshBuilder,
  center: Point,
  turn: Matrix4,
  add: () => void
): void => {
  const outer = mesh.transform.clone();
  mesh.transform.multiply(new Matrix4().makeTranslation(...center));
  mesh.transform.multiply(turn);
  add();
  mesh.transform.copy(outer);
};

/** A flat round lamp or plate that looks along Z. */
export const disc = (
  mesh: MeshBuilder,
  [x, y, z]: Point,
  radius: number,
  depth: number,
  face: string,
  rim: string
): void => {
  alongZ(mesh, [x, y, z], () => {
    mesh.lathe([
      [-depth, 0, face],
      [-depth, radius * 0.72, rim],
      [-depth, radius, rim],
      [depth, radius, rim],
      [depth, radius * 0.72, face],
      [depth, 0, face],
    ]);
  });
};

const addPlow = (mesh: MeshBuilder, tones: TruckTones, ramps: Ramps): void => {
  const { brown, hazard, chrome, navy, ink } = ramps;
  mesh.block({
    x: [-0.95, 0.95],
    y: [-0.34, 0.11],
    z: [2.42, 2.66],
    topZ: [2.38, 2.5],
    tones: [ink[0], chrome[0], chrome[1]],
  });
  // A rusty repair plate on the right half
  mesh.block({
    x: [-0.86, -0.3],
    y: [-0.26, 0.04],
    z: [2.5, 2.7],
    topZ: [2.5, 2.56],
    tones: [hazard[0], brown[1], brown[2]],
  });
  mesh.mirroredTube([0.55, -0.1, 2.1], [0.55, -0.1, 2.45], 0.1, tones.frame);
  for (const [x, length] of [
    [-0.78, 0.36],
    [-0.27, 0.5],
    [0.25, 0.3],
    [0.76, 0.44],
  ] as const) {
    mesh.block({
      x: [x - 0.1, x + 0.1],
      y: [-0.22, -0.02],
      z: [2.55, 2.6 + length],
      topX: [x - 0.08, x + 0.08],
      topZ: [2.52, 2.54 + length],
      tones: [ink[0], navy[2], chrome[1]],
    });
  }
};

/** The welded plates on the sides: [x of the outer face, y, z, half height, half length, turn in rad, color]. */
const SIDE_PLATES = [
  [-1.08, 0.34, 0.2, 0.2, 0.36, 0.12, "steel"],
  [-1.3, 0.51, 1.5, 0.14, 0.3, -0.08, "red"],
  [1.3, 0.52, -1.66, 0.15, 0.34, -0.08, "rust"],
  [1.3, 0.51, 1.5, 0.14, 0.24, 0.1, "red"],
] as const;

const addSidePlates = (
  mesh: MeshBuilder,
  paint: Record<"steel" | "red" | "rust", Tones>,
  bolt: string
): void => {
  for (const [x, y, z, high, long, turn, color] of SIDE_PLATES) {
    const side = Math.sign(x);
    const across = (from: number, to: number): [number, number] =>
      side > 0 ? [from, to] : [-to, -from];
    turned(mesh, [x, y, z], new Matrix4().makeRotationX(turn), () => {
      mesh.block({
        x: across(-0.12, 0),
        y: [-high, high],
        z: [-long, long],
        tones: paint[color],
      });
      for (const end of [-1, 1]) {
        const boltZ = end * (long - 0.08);
        mesh.block({
          x: across(0, 0.04),
          y: [high - 0.13, high - 0.03],
          z: [boltZ - 0.05, boltZ + 0.05],
          tones: flat(bolt),
        });
      }
    });
  }
};

/** The static scrap parts on the body. The jet is in `createJetGeometry`, because it shakes. */
export const addJunkburnerBody = (
  mesh: MeshBuilder,
  tones: TruckTones,
  ramps: Ramps
): void => {
  const { teal, brown, hazard, chrome, navy, ink, bone, blood, volt } = ramps;
  const metal = steelOf(ramps);
  const steel: Tones = [navy[2], metal, chrome[0]];
  const plate: Tones = [navy[2], metal, metal];
  const rust: Tones = [hazard[0], brown[1], brown[2]];
  addPlow(mesh, tones, ramps);
  addSidePlates(
    mesh,
    { steel: plate, red: [ink[0], blood[0], blood[1]], rust },
    ink[0]
  );

  // One large lamp on the left, and a smaller, dimmer one on the right
  disc(mesh, [0.66, 0.38, 2.42], 0.2, 0.1, volt[1], ink[0]);
  disc(mesh, [-0.68, 0.34, 2.42], 0.14, 0.08, hazard[0], ink[0]);

  // The bolted hood plate
  turned(mesh, [0.05, 0.76, 1.5], new Matrix4().makeRotationY(0.16), () => {
    mesh.block({
      x: [-0.45, 0.45],
      y: [-0.08, 0.08],
      z: [-0.35, 0.35],
      topFrontY: 0.04,
      tones: plate,
    });
    for (const x of [-0.34, 0.34]) {
      for (const z of [-0.24, 0.24]) {
        mesh.block({
          x: [x - 0.075, x + 0.075],
          y: [0.04, 0.12],
          z: [z - 0.075, z + 0.075],
          tones: flat(ink[0]),
        });
      }
    }
  });

  // Three steel bars across the windshield. They follow its slope.
  for (const share of [0.2, 0.5, 0.8]) {
    const y = 0.82 + 0.54 * share;
    const z = 1.17 - 0.7 * share;
    mesh.block({
      x: [-0.86 + 0.12 * share, 0.86 - 0.12 * share],
      y: [y - 0.05, y + 0.07],
      z: [z - 0.075, z + 0.075],
      tones: steel,
    });
  }

  // The roof plate
  mesh.block({
    x: [-0.6, 0.6],
    y: [1.42, 1.52],
    z: [-0.5, 0.5],
    tones: plate,
  });
  for (const x of [-0.45, 0.45]) {
    for (const z of [-0.35, 0.35]) {
      mesh.block({
        x: [x - 0.1, x + 0.1],
        y: [1.52, 1.58],
        z: [z - 0.1, z + 0.1],
        tones: flat(ink[0]),
      });
    }
  }

  // The left door comes from a different truck.
  mesh.block({
    x: [0.98, 1.06],
    y: [0, 0.74],
    z: [-0.62, 0.66],
    topX: [0.94, 1.0],
    tones: [ink[0], bone[0], bone[0]],
  });
  mesh.block({
    x: [1.04, 1.09],
    y: [0.48, 0.58],
    z: [-0.5, -0.28],
    tones: flat(ink[0]),
  });

  // A fuel can on each side of the bed
  mesh.mirrored({
    x: [1.0, 1.2],
    y: [0.2, 0.8],
    z: [-1.24, -0.84],
    tones: [ink[0], blood[0], blood[1]],
  });
  mesh.mirrored({
    x: [1.04, 1.16],
    y: [0.8, 0.9],
    z: [-1.02, -0.88],
    tones: steel,
  });

  // The broken right rear corner of the bed: a dark hole and two torn plates that lean out
  mesh.block({
    x: [-1.09, -0.72],
    y: [0.4, 0.83],
    z: [-2.4, -1.96],
    tones: flat(ink[0]),
  });
  mesh.block({
    x: [-1.16, -1.06],
    y: [0.36, 0.72],
    z: [-2.12, -1.86],
    topX: [-1.36, -1.28],
    topZ: [-2.04, -1.92],
    tones: rust,
  });
  mesh.block({
    x: [-0.86, -0.6],
    y: [0.4, 0.74],
    z: [-2.46, -2.36],
    topX: [-0.76, -0.64],
    topZ: [-2.64, -2.56],
    tones: [teal[0], teal[0], teal[1]],
  });

  // Two straps around the jet, the second one is crooked, and one chain
  for (const [z, turn] of [
    [-1.3, 0],
    [-2.05, 0.14],
  ] as const) {
    turned(mesh, [0, 1.1, z], new Matrix4().makeRotationY(turn), () => {
      const half = 0.1;
      mesh.mirrored({
        x: [0.5, 0.64],
        y: [-0.7, 0.3],
        z: [-half, half],
        tones: rust,
      });
      mesh.mirrored({
        x: [0.5, 0.64],
        y: [0.3, 0.63],
        z: [-half, half],
        topX: [0.2, 0.26],
        tones: rust,
      });
      mesh.block({
        x: [-0.26, 0.26],
        y: [0.54, 0.64],
        z: [-half, half],
        tones: rust,
      });
    });
  }
  const chain = 7;
  for (let i = 0; i < chain; i++) {
    const angle = Math.PI * (0.06 + (0.88 * i) / (chain - 1));
    const x = Math.cos(angle) * 0.6;
    const y = 1.1 + Math.sin(angle) * 0.6;
    mesh.block({
      x: [x - 0.08, x + 0.08],
      y: [y - 0.08, y + 0.08],
      z: [-1.76, -1.64],
      tones: i % 2 === 0 ? steel : flat(ink[0]),
    });
  }

  // The fuel pipe from the jet to the cabin
  mesh.tube([0.62, 1.2, -1.55], [0.74, 1.3, -0.95], 0.08, rust);
  mesh.tube([0.74, 1.3, -0.95], [0.62, 1.3, -0.3], 0.08, rust);
};

/** One round and one square tail light. */
export const addJunkburnerTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  const middle = (z[0] + z[1]) / 2;
  const depth = (z[1] - z[0]) / 2;
  disc(mesh, [0.72, 0.34, middle], 0.16, depth, tones[1], tones[1]);
  mesh.block({ x: [-0.86, -0.56], y: [0.02, 0.32], z, tones });
};

/** Runs `add` for each plate of the nozzle. In `add`, the Z axis follows the flare and y = 0 is its surface. */
const forEachPetal = (
  mesh: MeshBuilder,
  add: (index: number) => void
): void => {
  const flare = new Matrix4()
    .makeTranslation(0, NOZZLE_RADIUS, NOZZLE_Z)
    .multiply(new Matrix4().makeRotationX(FLARE_RAD));
  for (let i = 0; i < PLATE_COUNT; i++) {
    const turn = new Matrix4().makeRotationZ((i / PLATE_COUNT) * Math.PI * 2);
    turned(mesh, JET_CENTER, turn.multiply(flare), () => add(i));
  }
};

/**
 * The jet engine without its blades: a steel cylinder with an intake ring, two copper pipes and a wide nozzle of six
 * plates.
 */
export const createJetGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { chrome, navy, ink, blood, brown, hazard } = ramps;
  const metal = steelOf(ramps);
  const copper: Tones = [brown[1], brown[2], hazard[0]];
  const mesh = createScaledBuilder(atlas, size);
  alongZ(mesh, JET_CENTER, () => {
    // From the inside of the nozzle, around the outside, to the inside of the intake
    mesh.lathe([
      [-2.75, 0, blood[1]],
      [-2.75, 0.3, blood[0]],
      [NOZZLE_Z, 0.46, chrome[0]],
      [NOZZLE_Z, NOZZLE_RADIUS, ink[0]],
      [-2.6, 0.43, navy[2]],
      [-2.5, 0.55, brown[1]],
      [-2.2, 0.55, hazard[0]],
      [-2.12, 0.55, metal],
      [-1.5, 0.56, metal],
      [-1.42, 0.56, metal],
      [-1.18, 0.57, blood[1]],
      [-1.0, 0.57, metal],
      [-0.98, 0.62, chrome[0]],
      [-0.78, 0.62, chrome[0]],
      [INTAKE_Z, 0.56, chrome[1]],
      [INTAKE_Z, 0.47, navy[2]],
      [-0.92, 0.45, ink[0]],
      [-0.92, 0, ink[0]],
    ]);
  });
  forEachPetal(mesh, (i) => {
    mesh.block({
      x: [-0.2, 0.2],
      y: [-0.03, 0.04],
      z: [-0.06, 0.42],
      topX: [-0.17, 0.17],
      tones:
        i % 2 === 0 ? [ink[0], navy[2], metal] : [ink[0], brown[1], brown[2]],
    });
  });
  // The copper pipes go over the straps, from the intake ring to the nozzle.
  for (const side of [-1, 1]) {
    const pipe: Point[] = [
      [0.38 * side, 1.54, -0.9],
      [0.5 * side, 1.66, -1.14],
      [0.5 * side, 1.66, -2.24],
      [0.36 * side, 1.46, -2.56],
    ];
    for (let i = 1; i < pipe.length; i++) {
      mesh.tube(pipe[i - 1], pipe[i], 0.07, copper);
    }
  }
  return mesh.build();
};

/** The five blades of the intake, around the axis of the jet. The rig puts them at `JET_CENTER`. */
export const createJetBladesGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { chrome, navy, brown } = ramps;
  const mesh = createScaledBuilder(atlas, size);
  for (let i = 0; i < BLADE_COUNT; i++) {
    const turn = new Matrix4().makeRotationZ((i / BLADE_COUNT) * Math.PI * 2);
    turned(mesh, [0, 0, 0], turn, () => {
      mesh.block({
        x: [-0.06, 0.06],
        y: [0.08, 0.45],
        z: [-0.88, -0.8],
        topX: [-0.02, 0.2],
        tones: [navy[2], chrome[0], chrome[1]],
      });
    });
  }
  disc(mesh, [0, 0, -0.8], 0.14, 0.06, brown[2], brown[1]);
  return mesh.build();
};

const heatColor = ({ blood, hazard, volt }: Ramps, step: number): string =>
  [blood[2], hazard[1], volt[1]][step];

/** The hot nozzle. Steps 0 to 2 become hotter. `null` is the black nozzle of the cooldown. */
export const createJetHeatGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  step: number | null
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const color = step === null ? ramps.ink[0] : heatColor(ramps, step);
  alongZ(mesh, JET_CENTER, () => {
    mesh.lathe([
      [-2.79, 0, color],
      [-2.79, 0.29, color],
      [NOZZLE_Z - 0.03, 0.45, color],
      [NOZZLE_Z - 0.03, NOZZLE_RADIUS, color],
      [NOZZLE_Z + 0.02, NOZZLE_RADIUS, color],
    ]);
  });
  if (step === null) return mesh.build();
  // The plates get hot from their ends.
  forEachPetal(mesh, () => {
    mesh.block({
      x: [-0.17, 0.17],
      y: [0, 0.06],
      z: [-0.07, 0.08 + 0.1 * step],
      tones: flat(color),
    });
  });
  return mesh.build();
};

/** The long, thin jet flame of 1 m, from z = 0 to the rear. The rig changes its length. */
export const createJetFlameGeometry = (
  size: BodySize,
  { chrome, blue, hazard }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  for (const { from, to, half, color } of [
    { from: 0, to: 0.16, half: 0.3, color: blue[2] },
    { from: 0.16, to: 0.42, half: 0.22, color: chrome[1] },
    { from: 0.42, to: 0.6, half: 0.17, color: chrome[1] },
    { from: 0.6, to: 0.8, half: 0.14, color: hazard[1] },
    { from: 0.88, to: 1, half: 0.09, color: hazard[0] },
  ]) {
    mesh.block({
      x: [-half, half],
      y: [-half, half],
      z: [-to, -from],
      tones: flat(color),
    });
  }
  return mesh.build();
};
