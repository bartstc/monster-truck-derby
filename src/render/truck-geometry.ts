import { type BufferGeometry, MathUtils, Matrix4 } from "three";

import { addCyberFront, addCyberRig } from "./cyber-geometry";
import { addDraculaBody, addDraculaTail } from "./dracula-geometry";
import {
  addClosedBed,
  addFrostCrystals,
  addFrostJaw,
  addFrostTail,
  FROST_BACK,
} from "./frost-geometry";
import { addHadesBody, addHadesTail, createHadesZones } from "./hades-geometry";
import { addMammothBody, addMammothTail } from "./mammoth-geometry";
import {
  type BodySize,
  MeshBuilder,
  MODEL_HALF_SIZE,
  type Point,
  type Projection,
  range,
  type Section,
  type Tones,
} from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";
import {
  addThunderRam,
  addThunderRig,
  addThunderTail,
} from "./thunder-geometry";
import { addToxicBody, addToxicTail } from "./toxic-geometry";
import { createTones, type TruckTones } from "./truck-tones";

const TREAD_BLOCKS = 7;
/** The tail lights stand on the tailgate. The brake lamps are a bright copy in front of them. */
const TAIL_Z = [-2.42, -2.38] as const;
const BRAKE_Z = [-2.45, -2.43] as const;
/** Types with their own roof parts in place of the roof lamps. */
const ROOF_LAMPLESS = {
  thunder: true,
  dracula: true,
  toxic: true,
  hades: true,
};
/** The tail lights of a type. Cyberpunk has none, because its rear paint map and spoiler have them. */
const TAILS: Record<
  string,
  (mesh: MeshBuilder, tones: Tones, z: readonly [number, number]) => void
> = {
  thunder: addThunderTail,
  frost: addFrostTail,
  dracula: addDraculaTail,
  toxic: addToxicTail,
  mammoth: addMammothTail,
  hades: addHadesTail,
};
const SPOKES = 5;
/** Toxic: acid marks on the tire. A share of the turn, the inner and outer radius, and the half width, by radius. */
const SPLASHES = [
  [0.04, 0.64, 0.8, 0.06],
  [0.09, 0.7, 0.76, 0.12],
  [0.31, 0.66, 0.74, 0.05],
  [0.36, 0.6, 0.82, 0.03],
  [0.58, 0.68, 0.8, 0.08],
  [0.79, 0.62, 0.72, 0.04],
  [0.83, 0.72, 0.8, 0.1],
] as const;

const { z: HALF } = MODEL_HALF_SIZE;
const COWL_Z = 0.95;
const BED_Z = -0.75;
const BED_FLOOR = 0.4;
const ARCH_RADIUS = 0.92;
/** The end of the left exhaust pipe. */
const EXHAUST: Point = [0.5, -0.2, -2.6];
const ARCH_CENTER_Y = -0.55;

const SIDE: Projection = {
  map: "side",
  z: [HALF, -HALF],
  across: [0.75, -0.1],
};

/** A flat color or a paint map. */
type Surface = string | Projection;

/** The outline of the body at `z`: wheel arch, fender, shoulder and top edge. */
const bodySection = (z: number, wheelZ: number, topY: number): Section => {
  const toWheel = Math.abs(z) - wheelZ;
  const arch = ARCH_RADIUS ** 2 - toWheel ** 2;
  const lower = Math.max(
    -0.1,
    arch > 0 ? ARCH_CENTER_Y + Math.sqrt(arch) : -0.1
  );
  const fender = Math.max(0, 1 - (toWheel / 1.05) ** 2);
  // The corners are round, seen from above. The nose is narrower than the rear.
  const corner = MathUtils.clamp((Math.abs(z) - HALF + 0.5) / 0.5, 0, 1) ** 2;
  const width = 1 - corner * (z > 0 ? 0.2 : 0.08);
  return {
    z,
    outline: [
      [width + 0.26 * fender, lower],
      [width + 0.3 * fender, Math.max(lower + 0.07, 0.2)],
      [width + 0.22 * fender, Math.min(0.5 + 0.1 * fender, topY - 0.08)],
      [width - 0.02 + 0.06 * fender, topY - 0.03],
      [width - 0.14, topY],
    ],
  };
};

// AIDEV-NOTE: One function for each part, because Phase 3 detaches the hood, the doors and the bumpers.

const addFrame = (
  mesh: MeshBuilder,
  tones: TruckTones,
  wheelZ: number
): void => {
  // The dark inside of the body
  mesh.block({
    x: [-0.9, 0.9],
    y: [-0.04, 0.38],
    z: [-2.2, 2.2],
    tones: tones.frame,
  });
  mesh.block({
    x: [-0.4, 0.4],
    y: [-0.4, -0.04],
    z: [-1.2, 1.2],
    tones: tones.frame,
  });
  // Tubes to the axles
  mesh.mirroredTube(
    [0.62, -0.26, -0.8],
    [0.62, -0.26, 0.8],
    0.06,
    tones.chrome
  );
  for (const side of [-1, 1]) {
    mesh.mirroredTube(
      [0.62, -0.26, side * 0.8],
      [0.5, -0.52, side * (wheelZ - 0.1)],
      0.06,
      tones.chrome
    );
  }
};

const addFront = (
  mesh: MeshBuilder,
  tones: TruckTones,
  shoulder: Surface,
  wheelZ: number
): void => {
  // The hood goes down in a curve and drops at the nose.
  const sections = [...range(HALF, 2.1, 2), ...range(1.95, COWL_Z, 7)].map(
    (z) => {
      const share = (z - COWL_Z) / (HALF - COWL_Z);
      return bodySection(z, wheelZ, 0.8 - 0.1 * share ** 2 - 0.12 * share ** 8);
    }
  );
  mesh.shell({
    sections,
    strips: [SIDE, SIDE, SIDE, shoulder],
    top: { map: "hood", z: [HALF, COWL_Z], across: [0.9, -0.9] },
  });
  mesh.cap(sections[0], tones.body[0], 1);
  const z = HALF + 0.02;
  mesh.picture(
    [
      [-0.76, 0.1, z],
      [0.76, 0.1, z],
      [0.72, 0.5, z],
      [-0.72, 0.5, z],
    ],
    "front"
  );
  // Supercharger with an air intake
  mesh.block({
    x: [-0.26, 0.26],
    y: [0.7, 0.88],
    z: [1.25, 1.75],
    topX: [-0.22, 0.22],
    tones: tones.frame,
  });
  mesh.block({
    x: [-0.2, 0.2],
    y: [0.88, 1.06],
    z: [1.3, 1.7],
    topX: [-0.15, 0.15],
    topZ: [1.3, 1.58],
    tones: tones.chrome,
  });
};

const addDoors = (
  mesh: MeshBuilder,
  tones: TruckTones,
  shoulder: Surface,
  wheelZ: number,
  cyber: boolean
): void => {
  mesh.shell({
    sections: range(COWL_Z, BED_Z, 8).map((z) => bodySection(z, wheelZ, 0.8)),
    strips: [SIDE, SIDE, SIDE, shoulder],
    top: tones.body[1],
  });
  // Mirrors
  mesh.mirrored({
    x: [0.95, 1.2],
    y: [0.86, 1],
    z: [0.72, 0.86],
    topX: [0.98, 1.2],
    tones: tones.chrome,
  });
  // Side skirts with a neon line
  mesh.mirrored({
    x: [0.8, 1.14],
    y: [-0.36, -0.08],
    z: [-0.68, 0.68],
    topX: [0.8, 1.04],
    topZ: [-0.78, 0.78],
    tones: tones.body,
  });
  if (!cyber) return;
  mesh.mirrored({
    x: [1.04, 1.17],
    y: [-0.4, -0.3],
    z: [-0.68, 0.68],
    tones: tones.neon,
  });
};

const addCabin = (
  mesh: MeshBuilder,
  tones: TruckTones,
  shoulder: Surface,
  lampless: boolean
): void => {
  // The side view of the cabin, from the windshield to the rear window
  const profile = [
    [1.15, 0.79],
    [0.45, 1.36],
    [0.2, 1.46],
    [-0.15, 1.48],
    [-0.45, 1.42],
    [-0.75, 0.79],
  ] as const;
  const sections = profile.map(([z, y]): Section => {
    const width = 0.94 - (y - 0.79) * 0.26;
    const edge = y > 0.8 ? 0.07 : 0.01;
    return {
      z,
      outline: [
        [0.95, 0.76],
        [width, y - edge],
        [width - 0.12, y],
      ],
    };
  });
  const side: Projection = {
    map: "cabinSide",
    z: [1.15, BED_Z],
    across: [1.48, 0.74],
  };
  mesh.shell({
    sections: sections.slice(1, 5),
    strips: [side, shoulder],
    top: { map: "roof", z: [0.45, -0.45], across: [0.7, -0.7] },
  });
  for (const i of [0, 4]) {
    mesh.shell({
      sections: sections.slice(i, i + 2),
      strips: [side, shoulder],
      top: {
        map: i === 0 ? "windshield" : "rearWindow",
        z: i === 0 ? [0.45, 1.15] : [-0.45, BED_Z],
        across: i === 0 ? [0.82, -0.82] : [-0.82, 0.82],
      },
    });
  }
  // AIDEV-NOTE: The light bar is not higher than the roof, because `shell` in the truck data does not include it.
  mesh.block({
    x: [-0.62, 0.62],
    y: [1.3, 1.48],
    z: [0.36, 0.56],
    tones: tones.frame,
  });
  if (lampless) return;
  for (const x of [0.06, 0.36]) {
    mesh.mirrored({
      x: [x, x + 0.22],
      y: [1.33, 1.47],
      z: [0.56, 0.62],
      tones: tones.lamp,
    });
  }
};

const addBed = (
  mesh: MeshBuilder,
  tones: TruckTones,
  shoulder: Surface,
  wheelZ: number,
  cyber: boolean
): void => {
  const sections = range(BED_Z, -HALF, 11).map((z) => {
    const { outline } = bodySection(z, wheelZ, 0.8);
    const [x] = outline[4];
    return { z, outline: [...outline, [x - 0.02, BED_FLOOR] as const] };
  });
  mesh.shell({
    sections,
    strips: [SIDE, SIDE, SIDE, shoulder, tones.body[0]],
    top: tones.frame[0],
  });
  // Tailgate
  const rear = bodySection(-HALF, wheelZ, 0.8);
  mesh.cap(rear, tones.body[1], -1);
  mesh.block({
    x: [-0.8, 0.8],
    y: [BED_FLOOR, 0.8],
    z: [-HALF, -HALF + 0.1],
    tones: tones.body,
  });
  const z = -HALF - 0.02;
  mesh.picture(
    [
      [0.88, 0.16, z],
      [-0.88, 0.16, z],
      [-0.82, 0.74, z],
      [0.82, 0.74, z],
    ],
    "rear"
  );
  // Roll cage
  mesh.mirroredTube([0.62, 1.4, -0.5], [0.7, 0.72, -2], 0.06, tones.chrome);
  mesh.mirroredTube([0.66, 1.08, -1.2], [0.7, 0.5, -0.85], 0.05, tones.chrome);
  mesh.tube([-0.66, 1.08, -1.2], [0.66, 1.08, -1.2], 0.06, tones.chrome);
  if (!cyber) return;
  // A long, high spoiler on two slanted struts, with end plates. Not higher than the roof, see `addCabin`.
  mesh.mirrored({
    x: [0.5, 0.6],
    y: [0.78, 1.26],
    z: [-2.2, -2.02],
    topZ: [-2.42, -2.26],
    tones: tones.frame,
  });
  mesh.block({
    x: [-1.16, 1.16],
    y: [1.26, 1.34],
    z: [-2.66, -2.06],
    topZ: [-2.66, -2.16],
    tones: tones.body,
  });
  mesh.mirrored({
    x: [1.08, 1.16],
    y: [1.1, 1.44],
    z: [-2.7, -2.14],
    topZ: [-2.7, -2.36],
    tones: tones.frame,
  });
  mesh.block({
    x: [-1.08, 1.08],
    y: [1.34, 1.37],
    z: [-2.64, -2.6],
    tones: tones.neon,
  });
  // Linear tail lights: thin stacked lines over the full width
  for (const [y, half] of [
    [0.24, 0.8],
    [0.3, 0.84],
    [0.66, 0.84],
    [0.72, 0.8],
  ] as const) {
    mesh.block({
      x: [-half, half],
      y: [y, y + 0.03],
      z: [-2.41, -2.38],
      tones: tones.neon,
    });
  }
  // Antenna
  mesh.tube([-0.8, 0.78, -0.85], [-0.8, 1.7, -1.2], 0.035, tones.chrome);
  mesh.block({
    x: [-0.86, -0.74],
    y: [1.66, 1.8],
    z: [-1.28, -1.14],
    tones: tones.neon,
  });
  // Glowing tank
  const outer = mesh.transform.clone();
  mesh.transform.multiply(new Matrix4().makeTranslation(0, 0.56, -1.55));
  mesh.lathe([
    [-0.5, 0, tones.chrome[1]],
    [-0.5, 0.2, tones.chrome[1]],
    [-0.36, 0.22, tones.glow[1]],
    [0.36, 0.22, tones.chrome[1]],
    [0.5, 0.2, tones.chrome[1]],
    [0.5, 0, tones.chrome[1]],
  ]);
  mesh.transform.copy(outer);
};

const addBumpers = (mesh: MeshBuilder, tones: TruckTones): void => {
  const bumpers = [[-2.44, 0.04, -1]];
  // The front belongs to the type: the Thunder ram or the Cyberpunk splitter.
  for (const [z, y, side] of bumpers) {
    mesh.tube([-0.7, y, z], [0.7, y, z], 0.1, tones.chrome);
    mesh.mirroredTube(
      [0.66, y, z],
      [1.02, y, z - side * 0.28],
      0.1,
      tones.chrome
    );
  }
};

/** Everything that does not move against the chassis. */
const addExhausts = (mesh: MeshBuilder, tones: TruckTones): void => {
  mesh.mirroredTube([EXHAUST[0], -0.1, -2], EXHAUST, 0.1, tones.chrome);
};

/** `type` is the truck type. It selects the tones and the parts of the type. */
export const createBodyGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  type: string
): BufferGeometry => {
  const mesh = new MeshBuilder(atlas);
  const tones = createTones(ramps, type);
  const cyber = !(type in TAILS);
  const scaleZ = size.halfLength / MODEL_HALF_SIZE.z;
  const wheelZ = size.wheelZ / scaleZ;
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    scaleZ
  );
  addFrame(mesh, tones, wheelZ);
  const hades = type === "hades";
  // Only Hades has a different material for each part of the body.
  const zones = hades
    ? createHadesZones(tones, ramps)
    : { front: tones, cabin: tones, bed: tones };
  // The narrow strip between the sides and the top
  const shoulder = ({ body }: TruckTones): Surface =>
    type === "frost" ? FROST_BACK : body[2];
  addFront(mesh, zones.front, shoulder(zones.front), wheelZ);
  addDoors(mesh, zones.cabin, shoulder(zones.cabin), wheelZ, cyber);
  addCabin(mesh, zones.cabin, shoulder(zones.cabin), type in ROOF_LAMPLESS);
  addBed(mesh, zones.bed, shoulder(zones.bed), wheelZ, cyber);
  addBumpers(mesh, tones);
  if (!hades) addExhausts(mesh, tones);
  if (type === "thunder") {
    addThunderRam(mesh, tones);
    addThunderRig(mesh, tones);
  } else if (type === "frost") {
    addFrostJaw(mesh, tones);
    addFrostCrystals(mesh, tones);
  } else if (type === "dracula") {
    addDraculaBody(mesh, tones);
  } else if (type === "toxic") {
    addToxicBody(mesh, tones);
  } else if (type === "mammoth") {
    addClosedBed(mesh, tones);
    addMammothBody(mesh, tones);
  } else if (hades) {
    addHadesBody(mesh, tones, ramps);
  } else {
    addCyberFront(mesh, tones);
    addCyberRig(mesh, tones);
  }
  TAILS[type]?.(mesh, tones.lamp, TAIL_Z);
  return mesh.build();
};

/** The colors and the counts of the wheel of a type. */
interface WheelStyle {
  hub: string;
  ring: string;
  spoke: Tones;
  spokes: number;
  treadBlocks: number;
  /** Ice studs on the tread blocks. */
  studs?: Tones;
  /** Acid splashes on both sides of the tire. */
  splashes?: Tones;
  /** The side and the tread of the tire, if they are not the usual blue-gray. */
  wall?: string;
  tread?: string;
}

const wheelStyle = (ramps: Ramps, type: string): WheelStyle => {
  const {
    ink,
    navy,
    chrome,
    cyan,
    magenta,
    volt,
    blue,
    blood,
    teal,
    toxic,
    brown,
    bone,
    hazard,
  } = ramps;
  switch (type) {
    // Thunder: amber hub, yellow ring, blue rim, more and narrower tread blocks
    case "thunder":
      return {
        hub: volt[0],
        ring: volt[1],
        spoke: [blue[0], blue[2], blue[0]],
        spokes: 6,
        treadBlocks: 9,
      };
    // Frost: white rim, cyan ring, six spokes like a snowflake, and ice studs in the tread
    case "frost":
      return {
        hub: cyan[2],
        ring: cyan[1],
        spoke: [chrome[0], chrome[1], chrome[0]],
        spokes: 6,
        treadBlocks: TREAD_BLOCKS,
        studs: [cyan[1], cyan[2], cyan[2]],
      };
    // Dracula: crimson rim rings, a dark rim with four spokes like a cross, and more tread blocks
    case "dracula":
      return {
        hub: blood[2],
        ring: blood[1],
        spoke: [ink[0], blood[0], ink[0]],
        spokes: 4,
        treadBlocks: 8,
      };
    // Toxic: a lime hub, an acid-green ring and a teal rim with three spokes like a trefoil
    case "toxic":
      return {
        hub: toxic[2],
        ring: toxic[1],
        spoke: [teal[0], teal[2], teal[0]],
        spokes: 3,
        treadBlocks: 6,
        splashes: [toxic[0], toxic[1], toxic[1]],
      };
    // Mammoth: a bone hub, an amber ring and a brown rim with four thick spokes, and few large tread blocks
    case "mammoth":
      return {
        hub: bone[0],
        ring: hazard[0],
        spoke: [brown[0], brown[2], brown[0]],
        spokes: 4,
        treadBlocks: 6,
      };
    // Hades: an almost closed iron disc with a glowing ring
    case "hades":
      return {
        hub: brown[2],
        ring: hazard[1],
        spoke: [ink[0], blood[0], ink[0]],
        spokes: 8,
        treadBlocks: 8,
        wall: brown[1],
        tread: brown[0],
      };
    default:
      return {
        hub: magenta[1],
        ring: cyan[1],
        spoke: [navy[2], chrome[0], navy[2]],
        spokes: SPOKES,
        treadBlocks: TREAD_BLOCKS,
      };
  }
};

/** A wheel with its axle along X. Both sides look the same. */
export const createWheelGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  type: string
): BufferGeometry => {
  const { wheelRadius: radius } = size;
  const halfWidth = size.wheelWidth / 2;
  const { ink, navy } = ramps;
  const style = wheelStyle(ramps, type);
  const mesh = new MeshBuilder(atlas);

  // From the hub to the tread: hub, deep rim, bright ring, then the side of the tire, which bulges out over the rim
  const rimX = halfWidth * 0.72;
  const half = [
    [rimX, 0, style.hub],
    [rimX, radius * 0.1, ink[0]],
    [rimX - 0.08, radius * 0.34, style.ring],
    [rimX + 0.04, radius * 0.46, ink[0]],
    [halfWidth, radius * 0.62, ink[0]],
    [halfWidth, radius * 0.82, style.wall ?? navy[2]],
    [halfWidth * 0.86, radius * 0.92, ink[0]],
  ] as const;
  // A profile goes from -X to +X. The color of a point belongs to the surface after it.
  mesh.lathe([
    ...half.map(([x, r], i) => [-x, r, half[i][2]] as const),
    ...half
      .map(([x, r], i) => [x, r, half[Math.max(0, i - 1)][2]] as const)
      .reverse(),
  ]);

  // Large tread blocks. The gaps between them are the notches.
  for (let i = 0; i < style.treadBlocks; i++) {
    mesh.transform.makeRotationX((i / style.treadBlocks) * Math.PI * 2);
    mesh.block({
      x: [-halfWidth * 0.88, halfWidth * 0.88],
      y: [radius * 0.84, radius * 0.97],
      z: [-radius * 0.34, radius * 0.34],
      topX: [-halfWidth * 0.76, halfWidth * 0.76],
      topZ: [-radius * 0.3, radius * 0.3],
      tones: [ink[0], style.tread ?? navy[0], style.tread ?? navy[0]],
    });
    if (style.studs) {
      for (const x of [-0.45, 0, 0.45]) {
        mesh.block({
          x: [halfWidth * x - 0.05, halfWidth * x + 0.05],
          y: [radius * 0.97, radius * 1.0],
          z: [-0.05, 0.05],
          tones: style.studs,
        });
      }
    }
  }
  for (let i = 0; i < style.spokes; i++) {
    mesh.transform.makeRotationX((i / style.spokes) * Math.PI * 2);
    mesh.block({
      x: [-rimX + 0.01, rimX - 0.01],
      y: [radius * 0.08, radius * 0.37],
      z: [-radius * 0.07, radius * 0.07],
      topZ: [-radius * 0.11, radius * 0.11],
      tones: style.spoke,
    });
  }
  // Irregular acid marks on the sidewall: a share of the turn, the inner and outer radius, and the half width
  if (style.splashes) {
    for (const [turn, from, to, half] of SPLASHES) {
      mesh.transform.makeRotationX(turn * Math.PI * 2);
      mesh.mirrored({
        x: [halfWidth - 0.02, halfWidth + 0.015],
        y: [radius * from, radius * to],
        z: [-radius * half, radius * half],
        tones: style.splashes,
      });
    }
  }
  mesh.transform.identity();
  return mesh.build();
};

export const exhaustX = (size: BodySize): number =>
  (EXHAUST[0] * size.halfWidth) / MODEL_HALF_SIZE.x;
export const exhaustY = (size: BodySize): number =>
  (EXHAUST[1] * size.halfHeight) / MODEL_HALF_SIZE.y;
export const exhaustZ = (size: BodySize): number =>
  (EXHAUST[2] * size.halfLength) / MODEL_HALF_SIZE.z;

/** Two flames of 1 m, from z = 0 to the rear. The view moves them to `exhaustZ` and changes their length. */
export const createFlameGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { cyan, magenta } = ramps;
  const mesh = new MeshBuilder(atlas);
  const x = exhaustX(size);
  const y = exhaustY(size);
  // Blocks with clear steps look like pixel art. The last one is a separate spark.
  const steps = [
    { from: 0, to: 0.22, half: 0.16, color: cyan[2] },
    { from: 0.22, to: 0.48, half: 0.24, color: magenta[2] },
    { from: 0.48, to: 0.72, half: 0.15, color: magenta[1] },
    { from: 0.86, to: 1, half: 0.08, color: magenta[1] },
  ];
  for (const { from, to, half, color } of steps) {
    mesh.mirrored({
      x: [x - half, x + half],
      y: [y - half, y + half],
      z: [-to, -from],
      tones: [color, color, color],
    });
  }
  return mesh.build();
};

/** The bright rear strips. They cover the strips in the `rear` paint map, or the tail lights of the type. */
export const createBrakeLampGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  type: string
): BufferGeometry => {
  const { magenta, volt, cyan, blood, hazard } = ramps;
  const mesh = new MeshBuilder(atlas);
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    size.halfLength / MODEL_HALF_SIZE.z
  );
  const tail = TAILS[type];
  if (tail) {
    const colors: Record<string, string> = {
      thunder: volt[1],
      frost: cyan[2],
      dracula: blood[2],
      toxic: hazard[1],
      mammoth: hazard[1],
      hades: hazard[1],
    };
    const color = colors[type];
    tail(mesh, [color, color, color], BRAKE_Z);
    return mesh.build();
  }
  const core: Tones = [magenta[2], magenta[2], magenta[2]];
  const z = [-2.42, -2.36] as const;
  mesh.block({ x: [-0.86, 0.86], y: [0.49, 0.58], z, tones: core });
  mesh.mirrored({ x: [0.4, 0.87], y: [0.32, 0.41], z, tones: core });
  return mesh.build();
};

/** A bar from y = 0 to y = 1. The view stretches it between two points. */
export const createStrutGeometry = (
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { chrome, navy } = ramps;
  const mesh = new MeshBuilder(atlas);
  mesh.block({
    x: [-0.5, 0.5],
    y: [0, 1],
    z: [-0.5, 0.5],
    tones: [navy[2], chrome[0], chrome[0]],
  });
  return mesh.build();
};
