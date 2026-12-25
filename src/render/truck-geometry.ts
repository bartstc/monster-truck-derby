import { type BufferGeometry, MathUtils, Matrix4 } from "three";

import { addDemolisherBody, addDemolisherTail } from "./demolisher-geometry";
import {
  addClosedBed,
  addFrostCrystals,
  addFrostJaw,
  addFrostTail,
  FROST_BACK,
} from "./frost-geometry";
import { addGladiatorBody, addGladiatorTail } from "./gladiator-geometry";
import { addHadesBody, addHadesTail, createHadesZones } from "./hades-geometry";
import { addHornetBody, addHornetTail } from "./hornet-geometry";
import {
  addJunkburnerBody,
  addJunkburnerTail,
  flat,
  steelOf,
} from "./junkburner-geometry";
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
import { addNomadBody, addNomadTail } from "./nomad-geometry";
import { dim, type PaintAtlas, type Ramps } from "./paint-map";
import {
  addThunderRam,
  addThunderRig,
  addThunderTail,
} from "./thunder-geometry";
import { createTones, DUST, type TruckTones, YELLOW } from "./truck-tones";
import { addV8Body, addV8Tail } from "./v8-truck-geometry";

/** Types with their own parts on the hood and in front of the roof. */
const BARE = {
  junkburner: true,
  nomad: true,
  hornet: true,
  "v8-truck": true,
  demolisher: true,
  gladiator: true,
};
/** Types with a closed or full bed in place of the roll cage. */
const CAGELESS = {
  hornet: true,
  nomad: true,
  "v8-truck": true,
  demolisher: true,
  gladiator: true,
};
/** Types with their own exhaust pipes. */
const OWN_PIPES = {
  hades: true,
  mammoth: true,
  hornet: true,
  nomad: true,
  "v8-truck": true,
  demolisher: true,
  gladiator: true,
};
/** Types with their own rear bumper, or without one. */
const OWN_BUMPER = { hornet: true, nomad: true, mammoth: true };
const TREAD_BLOCKS = 7;
/** The tail lights stand on the tailgate. The brake lamps are a bright copy in front of them. */
const TAIL_Z = [-2.42, -2.38] as const;
const BRAKE_Z = [-2.45, -2.43] as const;
/** Types with their own roof parts in place of the roof lamps. */
const ROOF_LAMPLESS = {
  thunder: true,
  hades: true,
  junkburner: true,
  demolisher: true,
  gladiator: true,
};
/** The tail lights of a type. */
const TAILS: Record<
  string,
  (mesh: MeshBuilder, tones: Tones, z: readonly [number, number]) => void
> = {
  thunder: addThunderTail,
  frost: addFrostTail,
  mammoth: addMammothTail,
  hades: addHadesTail,
  junkburner: addJunkburnerTail,
  nomad: addNomadTail,
  hornet: addHornetTail,
  "v8-truck": addV8Tail,
  demolisher: addDemolisherTail,
  gladiator: addGladiatorTail,
};
const SPOKES = 5;
/** The length of the spike on the hub, in m. */
const SPIKE = 0.3;
/** The size of the rim of Gladiator, as a multiple of the usual one. */
const LARGE_RIM = 1.3;
const WIDE_REAR: Readonly<Record<string, number>> = {
  "v8-truck": 1.15,
  nomad: 1.4,
};
/** The tires of Gladiator look wider than in the sim. */
const GLADIATOR_WIDE = 1.3;
/** Half of the gap between the two tires of a double wheel, as a share of the half width. */
const DUAL_GAP = 0.1;
/** The side view of the cabin, from the windshield to the rear window: z and y. */
const CABIN = [
  [1.15, 0.79],
  [0.45, 1.36],
  [0.2, 1.46],
  [-0.15, 1.48],
  [-0.45, 1.42],
  [-0.75, 0.79],
] as const;
/** Hornet: a low, round roof far to the front. The engine cover continues it to the tail. */
const HORNET_CABIN = [
  [1.6, 0.74],
  [0.6, 1.07],
  [0.2, 1.18],
  [-0.2, 1.21],
  [-0.55, 1.19],
  [-1.25, 0.79],
] as const;
/** Bully: an old muscle coupe with a long hood and a roof that goes down to the tail in one line. */
const V8_CABIN = [
  [0.85, 0.79],
  [0.25, 1.24],
  [0.05, 1.31],
  [-0.35, 1.33],
  [-0.7, 1.27],
  [-1.7, 0.82],
] as const;
/** Demolisher: the upright cab of a pickup, with an almost vertical rear window in front of the open bed. */
const PICKUP_CABIN = [
  [1.12, 0.79],
  [0.62, 1.4],
  [0.4, 1.48],
  [-0.2, 1.5],
  [-0.55, 1.46],
  [-0.68, 0.79],
] as const;
const CABINS: Record<
  string,
  typeof CABIN | typeof HORNET_CABIN | typeof V8_CABIN | typeof PICKUP_CABIN
> = {
  hornet: HORNET_CABIN,
  "v8-truck": V8_CABIN,
  demolisher: PICKUP_CABIN,
};
/** How much narrower the nose is than the middle. Bully and Demolisher have a wide, square nose. */
const NOSE_TAPER = 0.2;
const V8_NOSE_TAPER = 0.07;
const HORNET_NOSE_TAPER = 0.1;
/** Hornet is wider at the wheels, and narrower between them. */
const HORNET_FLARE = 0.14;
const HORNET_WAIST = 0.07;
/** How much lower the hood is at the nose, in model meters. */
const HOOD_SLOPE = 0.1;
const HORNET_HOOD_SLOPE = 0.3;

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
const bodySection = (
  z: number,
  wheelZ: number,
  topY: number,
  type: string
): Section => {
  const hornet = type === "hornet";
  const taper = hornet
    ? HORNET_NOSE_TAPER
    : type === "v8-truck" || type === "demolisher"
      ? V8_NOSE_TAPER
      : NOSE_TAPER;
  const toWheel = Math.abs(z) - wheelZ;
  const arch = ARCH_RADIUS ** 2 - toWheel ** 2;
  const lower = Math.max(
    -0.1,
    arch > 0 ? ARCH_CENTER_Y + Math.sqrt(arch) : -0.1
  );
  const fender = Math.max(0, 1 - (toWheel / 1.05) ** 2);
  // The corners are round, seen from above. The nose is narrower than the rear.
  const corner = MathUtils.clamp((Math.abs(z) - HALF + 0.5) / 0.5, 0, 1) ** 2;
  const waist = hornet ? HORNET_WAIST * Math.max(0, 1 - z ** 2) : 0;
  const width = 1 - corner * (z > 0 ? taper : 0.08) - waist;
  const flare = hornet ? HORNET_FLARE * fender : 0;
  return {
    z,
    outline: [
      [width + 0.26 * fender + flare, lower],
      [width + 0.3 * fender + flare, Math.max(lower + 0.07, 0.2)],
      [
        width + 0.22 * fender + flare * 0.3,
        Math.min(0.5 + 0.1 * fender, topY - 0.08),
      ],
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
  wheelZ: number,
  type: string
): void => {
  const hornet = type === "hornet";
  const slope = hornet ? HORNET_HOOD_SLOPE : HOOD_SLOPE;
  // The hood goes down in a curve and drops at the nose.
  const sections = [...range(HALF, 2.1, 2), ...range(1.95, COWL_Z, 7)].map(
    (z) => {
      const share = (z - COWL_Z) / (HALF - COWL_Z);
      return bodySection(
        z,
        wheelZ,
        0.8 - slope * share ** 2 - 0.12 * share ** 8,
        type
      );
    }
  );
  mesh.shell({
    sections,
    strips: [SIDE, SIDE, SIDE, shoulder],
    top: { map: "hood", z: [HALF, COWL_Z], across: [0.9, -0.9] },
  });
  mesh.cap(sections[0], tones.body[0], 1);
  const z = HALF + 0.02;
  const top = hornet ? 0.37 : 0.5;
  mesh.picture(
    [
      [-0.76, 0.1, z],
      [0.76, 0.1, z],
      [0.72, top, z],
      [-0.72, top, z],
    ],
    "front"
  );
  if (type in BARE) return;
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
  type: string
): void => {
  mesh.shell({
    sections: range(COWL_Z, BED_Z, 8).map((z) =>
      bodySection(z, wheelZ, 0.8, type)
    ),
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
  // Side skirts
  mesh.mirrored({
    x: [0.8, 1.14],
    y: [-0.36, -0.08],
    z: [-0.68, 0.68],
    topX: [0.8, 1.04],
    topZ: [-0.78, 0.78],
    tones: tones.body,
  });
};

const addCabin = (
  mesh: MeshBuilder,
  tones: TruckTones,
  shoulder: Surface,
  type: string
): void => {
  const profile = CABINS[type] ?? CABIN;
  const [[cowlZ], [frontZ], , [, roofY], [rearZ], [endZ]] = profile;
  const sections = profile.map(([z, y]): Section => {
    // The cabin of Hornet is narrow, so that the fenders stand out.
    const width =
      type === "hornet" ? 0.84 - (y - 0.79) * 0.55 : 0.94 - (y - 0.79) * 0.26;
    const edge = y > 0.8 ? 0.07 : 0.01;
    return {
      z,
      outline: [
        [type === "hornet" ? 0.85 : 0.95, type === "hornet" ? 0.73 : 0.76],
        [width, y - edge],
        [width - 0.12, y],
      ],
    };
  });
  const side: Projection = {
    map: "cabinSide",
    z: [cowlZ, endZ],
    across: [roofY, 0.74],
  };
  mesh.shell({
    sections: sections.slice(1, 5),
    strips: [side, shoulder],
    top: { map: "roof", z: [frontZ, rearZ], across: [0.7, -0.7] },
  });
  for (const i of [0, 4]) {
    mesh.shell({
      sections: sections.slice(i, i + 2),
      strips: [side, shoulder],
      top: {
        map: i === 0 ? "windshield" : "rearWindow",
        z: i === 0 ? [frontZ, cowlZ] : [rearZ, endZ],
        across: i === 0 ? [0.82, -0.82] : [-0.82, 0.82],
      },
    });
  }
  if (type in BARE) return;
  // AIDEV-NOTE: The light bar is not higher than the roof, because `shell` in the truck data does not include it.
  mesh.block({
    x: [-0.62, 0.62],
    y: [1.3, 1.48],
    z: [0.36, 0.56],
    tones: tones.frame,
  });
  if (type in ROOF_LAMPLESS) return;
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
  type: string
): void => {
  const sections = range(BED_Z, -HALF, 11).map((z) => {
    const { outline } = bodySection(z, wheelZ, 0.8, type);
    const [x] = outline[4];
    return { z, outline: [...outline, [x - 0.02, BED_FLOOR] as const] };
  });
  mesh.shell({
    sections,
    strips: [SIDE, SIDE, SIDE, shoulder, tones.body[0]],
    top: tones.frame[0],
  });
  // Tailgate
  const rear = bodySection(-HALF, wheelZ, 0.8, type);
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
  if (type in CAGELESS) return;
  // Roll cage
  mesh.mirroredTube([0.62, 1.4, -0.5], [0.7, 0.72, -2], 0.06, tones.chrome);
  mesh.mirroredTube([0.66, 1.08, -1.2], [0.7, 0.5, -0.85], 0.05, tones.chrome);
  mesh.tube([-0.66, 1.08, -1.2], [0.66, 1.08, -1.2], 0.06, tones.chrome);
};

const addBumpers = (mesh: MeshBuilder, tones: TruckTones): void => {
  const bumpers = [[-2.44, 0.04, -1]];
  // The front belongs to the type: the Thunder ram or the Junkburner plow.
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
  const scaleZ = size.halfLength / MODEL_HALF_SIZE.z;
  const wheelZ = size.wheelZ / scaleZ;
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    scaleZ
  );
  if (type === "gladiator") {
    addGladiatorBody(mesh, ramps);
    addGladiatorTail(mesh, tones.lamp, TAIL_Z);
    return mesh.build();
  }
  addFrame(mesh, tones, wheelZ);
  const hades = type === "hades";
  // Only Hades has a different material for each part of the body.
  const zones = hades
    ? createHadesZones(tones, ramps)
    : { front: tones, cabin: tones, bed: tones };
  // The narrow strip between the sides and the top
  const shoulder = ({ body }: TruckTones): Surface =>
    type === "frost" ? FROST_BACK : type === "v8-truck" ? SIDE : body[2];
  addFront(mesh, zones.front, shoulder(zones.front), wheelZ, type);
  addDoors(mesh, zones.cabin, shoulder(zones.cabin), wheelZ, type);
  addCabin(
    mesh,
    zones.cabin,
    type === "v8-truck" ? tones.body[2] : shoulder(zones.cabin),
    type
  );
  addBed(mesh, zones.bed, shoulder(zones.bed), wheelZ, type);
  if (!(type in OWN_BUMPER)) addBumpers(mesh, tones);
  if (!(type in OWN_PIPES)) addExhausts(mesh, tones);
  if (type === "thunder") {
    addThunderRam(mesh, tones);
    addThunderRig(mesh, tones);
  } else if (type === "frost") {
    addFrostJaw(mesh, tones);
    addFrostCrystals(mesh, tones);
  } else if (type === "mammoth") {
    addClosedBed(mesh, tones);
    addMammothBody(mesh, tones, ramps);
  } else if (hades) {
    addHadesBody(mesh, tones, ramps);
  } else if (type === "nomad") {
    addNomadBody(mesh, tones, ramps);
  } else if (type === "v8-truck") {
    addV8Body(mesh, tones, ramps);
  } else if (type === "demolisher") {
    addDemolisherBody(mesh, tones, ramps);
  } else if (type === "hornet") {
    addHornetBody(mesh, ramps);
  } else {
    addJunkburnerBody(mesh, tones, ramps);
  }
  TAILS[type](mesh, tones.lamp, TAIL_Z);
  return mesh.build();
};

/** The colors and the counts of the wheel of a type. */
interface WheelStyle {
  hub: string;
  ring: string;
  spoke: Tones;
  spokes: number;
  treadBlocks: number;
  /** The width of a spoke, as a multiple of the usual width. */
  spokeWidth?: number;
  /** Half the length of a tread block, as a share of the radius. */
  blockLength?: number;
  /** Ice studs on the tread blocks. */
  studs?: Tones;
  /** The side and the tread of the tire, if they are not the usual blue-gray. */
  wall?: string;
  tread?: string;
  /** A closed disc in place of the deep rim, and a square plate with four bolts on it. */
  disc?: string;
  plate?: Tones;
  /** Nomad: six bolts on the closed disc. */
  bolts?: Tones;
  /** Gladiator: a blunt spike in the center, on both sides. */
  spike?: Tones;
  /** Gladiator: a larger rim, like the wheel of a chariot. */
  largeRim?: boolean;
  /** Deep gaps in the tread, so that the blocks show in the outline. The scrap tires always have them. */
  deep?: boolean;
  /** Gladiator: two rows of blocks with a groove between them. One row is half a block behind the other. */
  staggered?: boolean;
  /** Mammoth: a small nail on the shoulder of each block, on both sides. */
  nails?: Tones;
  /** Thunder: V bars in place of the blocks. */
  /** Two tires next to each other on one hub. Only with `chevrons`. */
  dual?: boolean;
  chevrons?: boolean;
  /** Junkburner: the parts that the owner put on the tire. */
  scrap?: Scrap;
}

/** Repairs of a tire. Each part is large, because small parts become noise at 480×270. */
interface Scrap {
  /** The tread blocks that are gone. */
  missing?: readonly number[];
  /** Turns the blocks to the left and to the right in turn, in rad. */
  skew?: number;
  /** The blocks with a steel plate over the tread and the side. */
  cleats?: readonly number[];
  cleat?: Tones;
  /** Bands of chain across the tire. */
  chains?: number;
  chain?: Tones;
  /** Boards on the side of the tire, at these angles in rad. */
  patches?: readonly number[];
  patch?: Tones;
}

const wheelStyle = (ramps: Ramps, type: string, index: number): WheelStyle => {
  const { ink, chrome, cyan, volt, blue, blood, brown, bone, hazard } = ramps;
  const { navy, violet } = ramps;
  switch (type) {
    // Thunder: amber hub, yellow ring, blue rim, and V bars
    case "thunder":
      return {
        hub: volt[0],
        ring: volt[1],
        spoke: [blue[0], blue[2], blue[0]],
        spokes: 6,
        treadBlocks: 9,
        deep: true,
        chevrons: true,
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
    // Mammoth: a bone hub, an amber ring, a brown rim with four thick spokes, and small nails on the tires
    case "mammoth":
      return {
        hub: bone[0],
        ring: hazard[0],
        spoke: [brown[0], brown[2], brown[0]],
        spokes: 4,
        treadBlocks: 6,
        deep: true,
        nails: [brown[0], brown[2], brown[2]],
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
    // Nomad: a closed steel hub with six bolts, and tractor tires with dust on them. The rear wheels are double.
    case "nomad":
      return {
        hub: ink[0],
        disc: ink[0],
        ring: brown[1],
        spoke: flat(ink[0]),
        spokes: 0,
        bolts: flat(steelOf(ramps)),
        treadBlocks: 10,
        chevrons: true,
        dual: index >= 2,
        wall: dim(bone[0], DUST),
        tread: brown[0],
        deep: true,
      };
    // Bully: a black rim with a red ring and five thick chrome spokes
    case "v8-truck":
      return {
        hub: chrome[1],
        ring: blood[2],
        spoke: [navy[1], chrome[0], navy[1]],
        spokes: 5,
        spokeWidth: 1.5,
        treadBlocks: 9,
        blockLength: 0.24,
        wall: ink[0],
        deep: true,
      };
    // Demolisher: a steel disc with an amber center and six bolts in a dark tire
    case "demolisher":
      return {
        hub: hazard[1],
        disc: steelOf(ramps),
        bolts: flat(ink[0]),
        ring: chrome[0],
        spoke: flat(ink[0]),
        spokes: 0,
        treadBlocks: 10,
        blockLength: 0.2,
        wall: ink[0],
        deep: true,
      };
    // Gladiator: the wheel of a chariot, with a bronze rim, eight spokes and a blunt spike, in a thick tire with heavy blocks
    case "gladiator":
      return {
        hub: dim(volt[0], 0.34),
        ring: dim(volt[0], 0.24),
        spoke: flat(dim(volt[0], 0.34)),
        spokes: 8,
        largeRim: true,
        spike: [ink[0], dim(chrome[0], 0.3), dim(chrome[0], 0.6)],
        treadBlocks: 9,
        blockLength: 0.23,
        staggered: true,
        deep: true,
        wall: ink[0],
        tread: dim(chrome[0], 0.09),
      };
    // Hornet: a dark violet rim with a thin yellow ring, and narrow paddles for sand
    case "hornet":
      return {
        hub: violet[0],
        ring: dim(volt[0], YELLOW),
        spoke: [ink[0], violet[1], ink[0]],
        spokes: 4,
        treadBlocks: 8,
        blockLength: 0.19,
        wall: ink[0],
        deep: true,
      };
    default:
      return junkburnerWheel(ramps, index);
  }
};

/**
 * Each wheel of Junkburner comes from a different truck: a bald tire with rusty plates, a tractor tire, a tire with
 * chains and a brown tire with patches.
 */
const junkburnerWheel = (ramps: Ramps, index: number): WheelStyle => {
  const { ink, navy, chrome, brown, hazard } = ramps;
  const metal = steelOf(ramps);
  const steel: Tones = [ink[0], metal, chrome[0]];
  const rust: Tones = [brown[0], brown[1], hazard[0]];
  const wheel = {
    hub: ink[0],
    ring: brown[1],
    spoke: rust,
    spokes: 0,
    treadBlocks: TREAD_BLOCKS,
    wall: ink[0],
    tread: navy[0],
  };
  switch (index) {
    case 0:
      return {
        ...wheel,
        disc: metal,
        treadBlocks: 6,
        scrap: { missing: [4], cleats: [0, 2], cleat: rust },
      };
    case 2:
      return {
        ...wheel,
        disc: brown[1],
        ring: hazard[0],
        scrap: { chains: 4, chain: steel },
      };
    case 3:
      return {
        ...wheel,
        disc: ink[0],
        plate: steel,
        wall: brown[0],
        tread: brown[0],
        treadBlocks: 8,
        scrap: { missing: [1, 5], patches: [0.6, 3.4], patch: steel },
      };
    default:
      // The tractor tire has few and high bars, and spokes from a wagon.
      return { ...wheel, spokes: SPOKES, treadBlocks: 8, scrap: { skew: 0.5 } };
  }
};

/** The number of different wheels. They have the same order as the wheels of the truck. */
export const wheelCount = (type: string): number =>
  type === "junkburner" || type === "v8-truck" || type === "nomad" ? 4 : 1;

/** The plates, the chains and the patches on a tire. They go over the tread by 2% of the radius at most. */
const addScrap = (
  mesh: MeshBuilder,
  scrap: Scrap,
  radius: number,
  halfWidth: number,
  treadBlocks: number
): void => {
  const across = (angle: number, inner: number, z: number, tones: Tones) => {
    mesh.transform.makeRotationX(angle);
    mesh.block({
      x: [-halfWidth - 0.04, halfWidth + 0.04],
      y: [radius * inner, radius * 1.02],
      z: [-radius * z, radius * z],
      tones,
    });
  };
  const { cleats = [], cleat, chains = 0, chain, patches = [], patch } = scrap;
  if (cleat) {
    for (const i of cleats)
      across((i / treadBlocks) * Math.PI * 2, 0.6, 0.2, cleat);
  }
  if (chain) {
    for (let i = 0; i < chains; i++)
      across(((i + 0.5) / chains) * Math.PI * 2, 0.5, 0.08, chain);
  }
  if (patch) {
    for (const angle of patches) {
      mesh.transform.makeRotationX(angle);
      mesh.block({
        x: [-halfWidth - 0.03, halfWidth + 0.03],
        y: [radius * 0.5, radius * 0.8],
        z: [-radius * 0.22, radius * 0.22],
        tones: patch,
      });
    }
  }
};

/** One V bar of the Thunder tread, at the current angle of the mesh. */
const addChevron = (
  mesh: MeshBuilder,
  radius: number,
  halfWidth: number,
  tones: Tones
): void => {
  const angle = mesh.transform.clone();
  const turn = new Matrix4();
  for (const side of [-1, 1]) {
    mesh.transform.copy(angle).multiply(turn.makeRotationY(side * 0.5));
    mesh.block({
      x: side < 0 ? [-halfWidth, 0.03] : [-0.03, halfWidth],
      y: [radius * 0.74, radius * 0.96],
      z: [-radius * 0.13, radius * 0.13],
      tones,
    });
  }
};

/** A wheel with its axle along X. Both sides look the same. */
export const createWheelGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  type: string,
  index: number
): BufferGeometry => {
  const { wheelRadius: radius } = size;
  // The rear tires of Bully and Nomad look wider. The sim does not know it.
  const wide =
    type === "gladiator"
      ? GLADIATOR_WIDE
      : index >= 2
        ? (WIDE_REAR[type] ?? 1)
        : 1;
  const halfWidth = (size.wheelWidth / 2) * wide;
  const { ink, navy } = ramps;
  const style = wheelStyle(ramps, type, index);
  const { scrap } = style;
  const deep = style.deep ?? scrap !== undefined;
  const mesh = new MeshBuilder(atlas);

  // From the hub to the tread: hub, deep rim, bright ring, then the side of the tire, which bulges out over the rim
  const rimX = halfWidth * 0.72;
  const rim = style.largeRim ? LARGE_RIM : 1;
  const half = [
    [rimX, 0, style.hub],
    [rimX, radius * 0.1, style.disc ?? ink[0]],
    [style.disc ? rimX : rimX - 0.08, radius * 0.34 * rim, style.ring],
    [rimX + 0.04, radius * (style.largeRim ? 0.54 : 0.46), ink[0]],
    [halfWidth, radius * 0.62, ink[0]],
    [halfWidth, radius * (deep ? 0.74 : 0.82), style.wall ?? navy[2]],
    [halfWidth * 0.86, radius * (deep ? 0.82 : 0.92), ink[0]],
  ] as const;
  // A profile goes from -X to +X. The color of a point belongs to the surface after it.
  mesh.lathe([
    ...half.map(([x, r], i) => [-x, r, half[i][2]] as const),
    ...(style.dual
      ? ([
          [-DUAL_GAP * halfWidth, radius * 0.82, ink[0]],
          [-DUAL_GAP * halfWidth, radius * 0.5, ink[0]],
          [DUAL_GAP * halfWidth, radius * 0.5, ink[0]],
          [DUAL_GAP * halfWidth, radius * 0.82, ink[0]],
        ] as const)
      : []),
    ...half
      .map(([x, r], i) => [x, r, half[Math.max(0, i - 1)][2]] as const)
      .reverse(),
  ]);

  const turn = new Matrix4();
  // Large tread blocks. The gaps between them are the notches.
  for (let i = 0; i < style.treadBlocks; i++) {
    if (scrap?.missing?.includes(i)) continue;
    mesh.transform.makeRotationX((i / style.treadBlocks) * Math.PI * 2);
    if (scrap?.skew) {
      turn.makeRotationY(i % 2 === 0 ? scrap.skew : -scrap.skew);
      mesh.transform.multiply(turn);
    }
    if (style.chevrons) {
      const tread = style.tread ?? navy[0];
      const tones: Tones = [ink[0], tread, tread];
      if (!style.dual) {
        addChevron(mesh, radius, halfWidth, tones);
        continue;
      }
      const angle = mesh.transform.clone();
      const center = (halfWidth * (1 + DUAL_GAP)) / 2;
      for (const side of [1, -1]) {
        mesh.transform
          .copy(angle)
          .multiply(turn.makeTranslation(side * center, 0, 0));
        addChevron(mesh, radius, (halfWidth * (1 - DUAL_GAP)) / 2, tones);
      }
      continue;
    }
    const length =
      radius *
      (style.blockLength ?? (scrap?.skew ? 0.15 : scrap ? 0.27 : 0.34));
    if (style.staggered) {
      const tread = style.tread ?? navy[0];
      for (const side of [0, 1]) {
        mesh.transform.makeRotationX(
          ((i + side / 2) / style.treadBlocks) * Math.PI * 2
        );
        const [outer, inner] = [halfWidth * 0.88, halfWidth * 0.08];
        const [topOuter, topInner] = [halfWidth * 0.76, halfWidth * 0.12];
        mesh.block({
          x: side ? [inner, outer] : [-outer, -inner],
          y: [radius * 0.74, radius * 0.97],
          z: [-length, length],
          topX: side ? [topInner, topOuter] : [-topOuter, -topInner],
          topZ: [-length * 0.88, length * 0.88],
          tones: [ink[0], tread, tread],
        });
      }
      continue;
    }
    mesh.block({
      x: [-halfWidth * 0.88, halfWidth * 0.88],
      y: [radius * (deep ? 0.74 : 0.84), radius * 0.97],
      z: [-length, length],
      topX: [-halfWidth * 0.76, halfWidth * 0.76],
      topZ: [-length * 0.88, length * 0.88],
      tones: [ink[0], style.tread ?? navy[0], style.tread ?? navy[0]],
    });
    if (style.nails) {
      mesh.block({
        x: [-halfWidth - 0.04, halfWidth + 0.04],
        y: [radius * 0.68, radius * 0.86],
        z: [-radius * 0.13, radius * 0.13],
        topX: [-halfWidth * 0.86, halfWidth * 0.86],
        topZ: [-radius * 0.08, radius * 0.08],
        tones: style.nails,
      });
    }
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
  const thick = style.spokeWidth ?? 1;
  for (let i = 0; i < style.spokes; i++) {
    mesh.transform.makeRotationX((i / style.spokes) * Math.PI * 2);
    mesh.block({
      x: [-rimX + 0.01, rimX - 0.01],
      y: [radius * 0.08, radius * 0.37 * rim],
      z: [-radius * 0.07 * thick, radius * 0.07 * thick],
      topZ: [-radius * 0.11 * thick, radius * 0.11 * thick],
      tones: style.spoke,
    });
  }
  if (style.bolts) {
    for (let i = 0; i < 6; i++) {
      mesh.transform.makeRotationX((i / 6) * Math.PI * 2);
      mesh.block({
        x: [-rimX - 0.05, rimX + 0.05],
        y: [radius * 0.25 - 0.075, radius * 0.25 + 0.075],
        z: [-0.075, 0.075],
        tones: style.bolts,
      });
    }
  }
  if (style.spike) {
    const [dark, mid, light] = style.spike;
    mesh.transform.identity();
    mesh.lathe([
      [-rimX - SPIKE, 0, light],
      [-rimX - SPIKE, 0.05, light],
      [-rimX, 0.17, dark],
      [rimX, 0.17, mid],
      [rimX + SPIKE, 0.05, light],
      [rimX + SPIKE, 0, light],
    ]);
  }
  if (scrap) addScrap(mesh, scrap, radius, halfWidth, style.treadBlocks);
  mesh.transform.identity();
  if (style.plate) {
    const half = radius * 0.3;
    mesh.block({
      x: [-rimX - 0.04, rimX + 0.04],
      y: [-half, half],
      z: [-half, half],
      tones: style.plate,
    });
    for (const y of [-0.17, 0.17]) {
      for (const z of [-0.17, 0.17]) {
        mesh.block({
          x: [-rimX - 0.08, rimX + 0.08],
          y: [radius * y - 0.06, radius * y + 0.06],
          z: [radius * z - 0.06, radius * z + 0.06],
          tones: [ink[0], ink[0], ink[0]],
        });
      }
    }
  }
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
  atlas: PaintAtlas,
  type: string
): BufferGeometry => {
  const { cyan, magenta, hazard, volt } = ramps;
  const [base, light, dark] =
    type in BARE
      ? [volt[1], hazard[1], hazard[0]]
      : [cyan[2], magenta[2], magenta[1]];
  const mesh = new MeshBuilder(atlas);
  const x = exhaustX(size);
  const y = exhaustY(size);
  // Blocks with clear steps look like pixel art. The last one is a separate spark.
  const steps = [
    { from: 0, to: 0.22, half: 0.16, color: base },
    { from: 0.22, to: 0.48, half: 0.24, color: light },
    { from: 0.48, to: 0.72, half: 0.15, color: dark },
    { from: 0.86, to: 1, half: 0.08, color: dark },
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

/** The bright brake lamps. They cover the tail lights of the type. */
export const createBrakeLampGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas,
  type: string
): BufferGeometry => {
  const { volt, cyan, hazard, blood } = ramps;
  const mesh = new MeshBuilder(atlas);
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    size.halfLength / MODEL_HALF_SIZE.z
  );
  const colors: Record<string, string> = {
    thunder: volt[1],
    frost: cyan[2],
    mammoth: hazard[1],
    hades: hazard[1],
    junkburner: blood[3],
    nomad: blood[3],
    hornet: blood[3],
    "v8-truck": blood[3],
    demolisher: blood[3],
    gladiator: blood[3],
  };
  const color = colors[type];
  TAILS[type](mesh, [color, color, color], BRAKE_Z);
  return mesh.build();
};

/** A bar from y = 0 to y = 1. The view stretches it between two points. */
export const createStrutGeometry = (
  ramps: Ramps,
  atlas: PaintAtlas,
  type: string
): BufferGeometry => {
  const { chrome, navy } = ramps;
  const mesh = new MeshBuilder(atlas);
  mesh.block({
    x: [-0.5, 0.5],
    y: [0, 1],
    z: [-0.5, 0.5],
    tones:
      type === "nomad" ? flat(steelOf(ramps)) : [navy[2], chrome[0], chrome[0]],
  });
  return mesh.build();
};
