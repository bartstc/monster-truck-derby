import { type BufferGeometry, MathUtils } from "three";

import { flat } from "./junkburner-geometry";
import {
  type BodySize,
  createScaledBuilder,
  MeshBuilder,
  type Point,
  range,
  type Tones,
} from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";
import { type TruckTones } from "./truck-tones";

// AIDEV-NOTE: Mammoth is an original design: a heavy, furry truck with two curved tusks. It shares the closed box
// of Frost, without the fin.

/** The tusk, from the root at the bumper to the tip, in one smooth curve. Each row: x, y, z, half thickness. The tusks
 * bend in toward the center at the tip. */
const TUSK = [
  [0.62, 0.02, 2.3, 0.25],
  [0.65, -0.1, 2.66, 0.23],
  [0.65, -0.09, 3.0, 0.2],
  [0.62, 0.06, 3.3, 0.16],
  [0.57, 0.33, 3.53, 0.125],
  [0.51, 0.66, 3.66, 0.095],
  [0.46, 0.98, 3.68, 0.095],
] as const;
/** The parts of a tusk, from the base to the tip. */
export const TUSK_PARTS = TUSK.length - 1;
/** The glow is larger than the tusk by this distance. In m. */
const GLOW_MARGIN = 0.02;
/** The right tusk is broken: its last part has only this share of the length. */
const BROKEN_TIP = 0.2;
/** The tusk parts with a steel band. AIDEV-NOTE: Keep the details of Mammoth few and large, because small ones look noisy. */
const BANDED_PARTS = [2];
/** The y and the z of the point around which the trunk turns. */
export const TRUNK_PIVOT = [0.45, 2.72] as const;
const TRUNK_PARTS = 4;
/** The length of one part of the trunk. */
const TRUNK_PART = 0.2;

/** The open end of the left side pipe. */
export const MAMMOTH_EXHAUST: Point = [1.52, -0.2, -0.74];
/** The boost flames turn out by this angle, so that they pass the rear wheels. */
export const MAMMOTH_FLAME_TURN_RAD = 1.1;

const TUFTS = 4;
/** The wide locks of fur along each side, from the front to the rear: z and the lower end. */
const LOCKS = [
  [1.98, 0.1],
  [1.48, 0.02],
  [0.98, 0.1],
  [0.48, -0.12],
  [-0.02, -0.02],
  [-0.52, -0.12],
  [-1.02, 0.1],
  [-1.52, 0.02],
  [-2.02, 0.12],
] as const;
/** The locks of the brow: x and the lower end. The low one is beside the eye. */
const BROW_LOCKS = [
  [0.2, 0.42],
  [0.78, 0.34],
] as const;
/** The hump behind the cabin: z, the height and half the width. */
const HUMP = [
  [-0.3, 1.46, 0.34],
  [-0.5, 1.82, 0.52],
  [-0.8, 1.98, 0.58],
  [-1.15, 1.82, 0.52],
  [-1.6, 1.34, 0.4],
] as const;
/** The z of each rib of bone over the box. */
const RIBS = [-1.36, -1.72, -2.08] as const;
const BLANKET_Z = [-1.1, -2.24] as const;

/** The outline of the closed box at `z`, moved out by `margin`. It must agree with `addClosedBed`. */
const boxOutline = (
  z: number,
  margin: number
): readonly (readonly [number, number])[] => {
  const share = (-0.42 - z) / 1.98;
  const y = 1.42 - 0.5 * share ** 2;
  const width = 0.94 - (y - 0.79) * 0.26 - 0.16 * share ** 4;
  return [
    [0.95 - 0.12 * share ** 4 + margin, 0.78],
    [width + margin, y - 0.07],
    [width - 0.14 - 0.1 * share ** 2, y + margin],
  ];
};

/** The outer side of the body at `z`: it is wider at the wheels. */
const sideX = (z: number): number =>
  1.02 + 0.28 * Math.max(0, 1 - ((Math.abs(z) - 1.55) / 1.05) ** 2);

/** The height of the back at `z`: the hump and then the box. */
const backY = (z: number): number => {
  const next = HUMP.findIndex(([at]) => at <= z);
  if (next < 1) return 1.42 - 0.5 * ((-0.42 - z) / 1.98) ** 2;
  const [z0, y0] = HUMP[next - 1];
  const [z1, y1] = HUMP[next];
  return MathUtils.mapLinear(z, z0, z1, y0, y1);
};

/** Wide locks of fur in one color along the sides, over the top of the wheels. */
const addFur = (mesh: MeshBuilder, { brown }: Ramps): void => {
  for (const [z, low] of LOCKS) {
    const x = sideX(z);
    mesh.mirrored({
      x: [x - 0.12, x + 0.05],
      y: [low, 0.4],
      z: [z - 0.14, z - 0.04],
      topX: [x - 0.2, x + 0.04],
      topZ: [z - 0.26, z + 0.26],
      tones: flat(brown[1]),
    });
  }
  // The brow
  for (const [x, low] of BROW_LOCKS) {
    mesh.mirrored({
      x: [x - 0.06, x + 0.06],
      y: [low, 0.7],
      z: [2.62, 2.7],
      topX: [x - 0.2, x + 0.2],
      topZ: [2.36, 2.56],
      tones: flat(brown[1]),
    });
  }
};

/** A dark red blanket on the box, and three thick ribs of bone over it. */
const addWarGear = (mesh: MeshBuilder, { blood }: Ramps, bone: Tones): void => {
  mesh.shell({
    sections: range(BLANKET_Z[0], BLANKET_Z[1], 3).map((z) => ({
      z,
      outline: boxOutline(z, 0.03),
    })),
    strips: [blood[0], blood[0]],
    top: blood[0],
  });
  for (const z of RIBS) {
    const [low, shoulder, top] = boxOutline(z, 0.07);
    mesh.mirroredTube([0, top[1] + 0.02, z], [top[0], top[1], z], 0.075, bone);
    mesh.mirroredTube(
      [top[0], top[1], z],
      [shoulder[0], shoulder[1], z],
      0.075,
      bone
    );
    mesh.mirroredTube(
      [shoulder[0], shoulder[1], z],
      [low[0] + 0.04, low[1] + 0.06, z + 0.08],
      0.07,
      bone
    );
  }
};

/** A bumper from one long bone, and a short tail of fur over it. */
const addRear = (mesh: MeshBuilder, { brown }: Ramps, bone: Tones): void => {
  mesh.tube([-0.86, 0.04, -2.5], [0.86, 0.04, -2.5], 0.09, bone);
  for (const y of [-0.05, 0.13]) {
    mesh.mirrored({
      x: [0.82, 1.04],
      y: [y - 0.1, y + 0.1],
      z: [-2.62, -2.4],
      tones: bone,
    });
  }
  mesh.block({
    x: [-0.07, 0.07],
    y: [0.34, 0.8],
    z: [-2.66, -2.54],
    topZ: [-2.52, -2.36],
    tones: flat(brown[1]),
  });
  mesh.block({
    x: [-0.05, 0.05],
    y: [0.08, 0.36],
    z: [-2.68, -2.6],
    topX: [-0.13, 0.13],
    topZ: [-2.72, -2.52],
    tones: flat(brown[2]),
  });
};

/** Mammoth: a round brow over the grille, small eyes, side pipes, fur and war gear. The trunk, the tusks and the
 * hump with its ridge of fur move, so they are separate meshes in `MammothRig`. */
export const addMammothBody = (
  mesh: MeshBuilder,
  tones: TruckTones,
  ramps: Ramps
): void => {
  addFur(mesh, ramps);
  addWarGear(mesh, ramps, tones.bone);
  addRear(mesh, ramps, tones.bone);
  // A heavy, round brow over the grille
  mesh.block({
    x: [-0.9, 0.9],
    y: [0.3, 0.78],
    z: [2.1, 2.62],
    topX: [-0.7, 0.7],
    topZ: [2.1, 2.4],
    topFrontY: 0.5,
    tones: tones.body,
  });
  // Small eyes under the brow
  mesh.mirrored({
    x: [0.42, 0.62],
    y: [0.4, 0.48],
    z: [2.6, 2.64],
    tones: tones.lamp,
  });
  // Side pipes on the side skirts: a thick chrome pipe from the front wheel to the rear wheel, with bronze heat rings.
  // AIDEV-NOTE: The pipes stand out of the skirt (x 1.14), because the body hides parts inside it.
  mesh.mirrored({
    x: [1.14, 1.34],
    y: [-0.34, -0.12],
    z: [-0.72, 0.72],
    topX: [1.16, 1.3],
    tones: tones.chrome,
  });
  for (let i = 0; i < 4; i++) {
    const z = 0.5 - i * 0.34;
    mesh.mirrored({
      x: [1.13, 1.37],
      y: [-0.36, -0.1],
      z: [z - 0.05, z + 0.05],
      tones: tones.glow,
    });
  }
  // The end of each pipe bends out in front of the rear wheel.
  mesh.mirroredTube([1.24, -0.23, -0.6], MAMMOTH_EXHAUST, 0.1, tones.chrome);
};

/** One boost flame of a side pipe, 1 m along -Z. The view turns it out and moves it to `MAMMOTH_EXHAUST`. */
export const createMammothFlameGeometry = (
  { cyan, magenta }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = new MeshBuilder(atlas);
  // Blocks with clear steps, as in `createFlameGeometry`. The last one is a separate spark.
  for (const { from, to, half, color } of [
    { from: 0, to: 0.22, half: 0.13, color: cyan[2] },
    { from: 0.22, to: 0.48, half: 0.2, color: magenta[2] },
    { from: 0.48, to: 0.72, half: 0.13, color: magenta[1] },
    { from: 0.86, to: 1, half: 0.07, color: magenta[1] },
  ]) {
    mesh.block({
      x: [-half, half],
      y: [-half, half],
      z: [-to, -from],
      tones: [color, color, color],
    });
  }
  return mesh.build();
};

/** Mammoth tail lights: two round lamps on each side, from rows of blocks like a pixel circle. */
export const addMammothTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  for (const [cx, cy] of [
    [0.5, 0.6],
    [0.76, 0.6],
  ] as const) {
    // The half width of each row, from the middle row out
    for (const [row, half] of [
      [0, 0.1],
      [1, 0.09],
      [2, 0.06],
    ] as const) {
      for (const sign of row === 0 ? [0] : [-1, 1]) {
        const y = cy + sign * row * 0.04;
        mesh.mirrored({
          x: [cx - half, cx + half],
          y: [y - 0.02, y + 0.02],
          z,
          tones,
        });
      }
    }
  }
};

/**
 * Two tusks in one color, from bars between the rows. The bars go from the base to the tip. The tip of the right tusk is
 * broken. `bands` adds steel bands. The glow has none, because each of its parts must have the same number of vertices.
 */
export const createMammothTuskGeometry = (
  size: BodySize,
  atlas: PaintAtlas,
  color: string,
  bands?: Tones
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const margin = bands ? 0 : GLOW_MARGIN;
  for (let i = 0; i < TUSK_PARTS; i++) {
    const [x0, y0, z0, half] = TUSK[i];
    const [x1, y1, z1] = TUSK[i + 1];
    const at = (share: number, side: number): Point => [
      MathUtils.lerp(x0, x1, share) * side,
      MathUtils.lerp(y0, y1, share),
      MathUtils.lerp(z0, z1, share),
    ];
    const end = i === TUSK_PARTS - 1 ? BROKEN_TIP : 1;
    mesh.tube(at(0, 1), at(1, 1), half + margin, flat(color));
    mesh.tube(at(0, -1), at(end, -1), half + margin, flat(color));
    if (bands && BANDED_PARTS.includes(i)) {
      mesh.mirroredTube(at(0.3, 1), at(0.6, 1), half + 0.03, bands);
    }
  }
  return mesh.build();
};

/** The trunk: parts that become thinner, with a dark ring between them. It hangs from its pivot over the bumper. */
export const createMammothTrunkGeometry = (
  size: BodySize,
  { brown }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  for (let i = 0; i < TRUNK_PARTS; i++) {
    const half = 0.23 - i * 0.025;
    const top = -i * TRUNK_PART;
    mesh.block({
      x: [0.02 - half, half - 0.02],
      y: [top - TRUNK_PART, top],
      z: [-half * 0.6, half * 0.6],
      topX: [-half, half],
      tones: [brown[0], brown[1], brown[1]],
    });
    mesh.block({
      x: [-half - 0.02, half + 0.02],
      y: [top - TRUNK_PART, top - TRUNK_PART + 0.05],
      z: [-half * 0.6 - 0.02, half * 0.6 + 0.02],
      tones: flat(brown[0]),
    });
  }
  return mesh.build();
};

/**
 * The hump behind the cabin, and a ridge of thick tufts along the hump and the box. They go deep, so that they can rise.
 */
export const createMammothRidgeGeometry = (
  size: BodySize,
  { brown }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  mesh.shell({
    sections: HUMP.map(([z, y, half]) => ({
      z,
      outline: [
        [half + 0.2, 1.0],
        [half + 0.06, y - 0.24],
        [half - 0.18, y],
      ],
    })),
    strips: [brown[1], brown[1]],
    top: brown[2],
  });
  for (let i = 0; i < TUFTS; i++) {
    const z = -0.55 - i * 0.48;
    const y = backY(z);
    mesh.block({
      x: [-0.28, 0.28],
      y: [y - 0.26, y + (i % 2 === 0 ? 0.32 : 0.24)],
      z: [z - 0.22, z + 0.22],
      topX: [-0.1, 0.1],
      topZ: [z - 0.36, z - 0.16],
      tones: [brown[0], brown[1], brown[2]],
    });
  }
  return mesh.build();
};

/** The eyes in one bright color, larger than the idle eyes. */
export const createMammothEyeGeometry = (
  size: BodySize,
  atlas: PaintAtlas,
  color: string
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  mesh.mirrored({
    x: [0.36, 0.66],
    y: [0.44, 0.62],
    z: [2.6, 2.76],
    tones: [color, color, color],
  });
  return mesh.build();
};
