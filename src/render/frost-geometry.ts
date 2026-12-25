import {
  type MeshBuilder,
  type Projection,
  range,
  type Section,
  type Tones,
} from "./mesh-builder";
import { type TruckTones } from "./truck-tones";

// AIDEV-NOTE: Frost is an original ice shark. Do not copy the head, the teeth or the fins of a real shark truck.

/** The dithered back color of Frost. The map has no picture, so it can be on each surface. */
export const FROST_BACK: Projection = {
  map: "roof",
  z: [2.35, -2.4],
  across: [0.94, -0.94],
};
const TEETH = 5;

/** Frost: a short snout over a wide dark mouth with thick icicle teeth, a frozen lower jaw and angled ice eyes. */
export const addFrostJaw = (mesh: MeshBuilder, tones: TruckTones): void => {
  // The snout. Its front face is the upper lip.
  mesh.block({
    x: [-0.94, 0.94],
    y: [0.4, 0.78],
    z: [2.2, 2.72],
    topX: [-0.8, 0.8],
    topZ: [2.2, 2.6],
    topFrontY: 0.7,
    tones: tones.body,
    paint: { top: "roof" },
  });
  // The lower jaw, a frozen ram. It is longer than the snout, so the mouth shows from above.
  mesh.block({
    x: [-0.98, 0.98],
    y: [-0.24, 0.02],
    z: [2.24, 3.0],
    topX: [-0.92, 0.92],
    tones: tones.body,
  });
  // The dark mouth
  mesh.block({
    x: [-0.9, 0.9],
    y: [0, 0.42],
    z: [2.24, 2.68],
    tones: tones.mouth,
  });
  mesh.block({
    x: [-0.86, 0.86],
    y: [0.02, 0.04],
    z: [2.6, 2.94],
    tones: tones.mouth,
  });
  // Icicle teeth
  for (let i = 0; i < TEETH; i++) {
    const x = (i - (TEETH - 1) / 2) * 0.36;
    mesh.block({
      x: [x - 0.05, x + 0.05],
      y: [0.08, 0.44],
      z: [2.72, 2.8],
      topX: [x - 0.11, x + 0.11],
      topZ: [2.64, 2.82],
      tones: tones.teeth,
    });
  }
  // Dark sockets, so that the eyes show on the pale snout
  mesh.mirrored({
    x: [0.18, 0.62],
    y: [0.46, 0.76],
    z: [2.5, 2.74],
    topX: [0.4, 0.86],
    topZ: [2.36, 2.66],
    tones: tones.mouth,
  });
  // Ice eyes: the inner end is low, the outer end is high
  mesh.mirrored({
    x: [0.24, 0.48],
    y: [0.52, 0.82],
    z: [2.5, 2.8],
    topX: [0.52, 0.76],
    topZ: [2.44, 2.72],
    tones: tones.lamp,
  });
};

/** A closed, streamlined box over the bed, with a dark side window. Frost and Mammoth have it. */
export const addClosedBed = (
  mesh: MeshBuilder,
  tones: TruckTones,
  top: string | Projection = tones.body[2]
): void => {
  // A closed, streamlined box over the bed, from the rear of the cabin roof to the tailgate. The roof goes down in a
  // curve to the rear, and the box becomes narrower at its end.
  const sections = range(-0.42, -2.4, 8).map((z): Section => {
    const share = (-0.42 - z) / 1.98;
    const y = 1.42 - 0.5 * share ** 2;
    const width = 0.94 - (y - 0.79) * 0.26 - 0.16 * share ** 4;
    return {
      z,
      outline: [
        [0.95 - 0.12 * share ** 4, 0.76],
        [width, y - 0.07],
        [width - 0.14 - 0.1 * share ** 2, y],
      ],
    };
  });
  mesh.shell({
    sections,
    strips: [tones.body[1], top],
    top,
  });
  mesh.cap(sections[sections.length - 1], tones.body[1], -1);
  // A dark side window at the front of the box. It follows the slant of the side.
  mesh.mirrored({
    x: [0.867, 0.902],
    y: [1.0, 1.3],
    z: [-1.1, -0.6],
    topX: [0.795, 0.83],
    tones: tones.frame,
  });
};

/** The top edge of the fin, from the front to the rear: z and y. The two steps down are chips in the ice. */
const FIN_FRONT = [
  [-0.7, 1.24],
  [-1.12, 1.62],
  [-1.16, 1.46],
  [-1.5, 1.86],
] as const;
const FIN_REAR = [
  [-1.5, 1.86],
  [-1.66, 2.0],
  [-1.7, 1.84],
  [-2.04, 2.3],
  [-2.1, 2.3],
] as const;
const FIN_BASE = 1.02;
/** The y and the z of the point from which the fin grows in Cryo Mode. */
export const FIN_PIVOT = [FIN_BASE, -1.4] as const;

/**
 * The dorsal fin of Frost, swept back: one hard face in front of its thickest line and one behind it. `margin` makes it
 * larger for the glow.
 */
export const addFrostFin = (
  mesh: MeshBuilder,
  front: string,
  rear: string,
  edge: string,
  margin = 0
): void => {
  const section = (z: number, y: number, low = FIN_BASE): Section => {
    // The fin is thickest at z = -1.5.
    const half = 0.2 - 0.13 * (Math.abs(z + 1.5) / 0.8) + margin;
    return {
      z,
      outline: [
        [half, low],
        [Math.min(half, 0.1 + margin), y + margin],
      ],
    };
  };
  mesh.shell({
    sections: FIN_FRONT.map(([z, y]) => section(z, y)),
    strips: [front],
    top: edge,
  });
  mesh.shell({
    sections: [
      ...FIN_REAR.map(([z, y]) => section(z, y)),
      section(-2.34 - margin, 2.3, 2.2),
    ],
    strips: [rear],
    top: edge,
  });
};

/** Frost: the closed box, a crystal dorsal fin, a tail fin and gills. */
export const addFrostCrystals = (
  mesh: MeshBuilder,
  tones: TruckTones
): void => {
  addClosedBed(mesh, tones, FROST_BACK);
  // AIDEV-NOTE: The fin is higher than the roof, so the collision `shell` in the truck data does not include its top.
  const [dark, light, white] = tones.ice;
  addFrostFin(mesh, light, dark, white);
  // A patch of frost at the base of the fin, with a rough outline
  for (const [z, half, y] of [
    [-0.72, 0.24, 1.44],
    [-1.02, 0.42, 1.42],
    [-1.34, 0.34, 1.34],
    [-1.64, 0.46, 1.22],
    [-1.94, 0.3, 1.12],
  ] as const) {
    mesh.block({
      x: [-half, half],
      y: [y - 0.3, y],
      z: [z - 0.16, z + 0.16],
      topX: [0.06 - half, half - 0.06],
      tones: [white, white, white],
    });
  }
  addFrostPlates(mesh, tones.ice);
  addFrostTailFin(mesh, light, dark, white);
  addFrostSideFins(mesh, light, dark, white);
  addFrostGills(mesh, tones.mouth);
};

/** The ice plates along the back: x, z, the height of the base and the height of the plate. */
const PLATES = [
  [0.42, 0.12, 1.44, 0.3],
  [0.5, -0.34, 1.42, 0.44],
  [0.54, -0.82, 1.38, 0.58],
  [0.54, -1.3, 1.3, 0.5],
  [0.5, -1.76, 1.18, 0.4],
  [0.42, -2.14, 1.02, 0.28],
] as const;

/** A row of ice plates on each side of the fin. They lean out and back, and each one has a dark rear half. */
const addFrostPlates = (
  mesh: MeshBuilder,
  [dark, light, white]: Tones
): void => {
  for (const [x, z, y, height] of PLATES) {
    const top = [x + 0.1, x + 0.16] as const;
    mesh.mirrored({
      x: [x - 0.07, x + 0.07],
      y: [y - 0.14, y + height],
      z: [z, z + 0.24],
      topX: top,
      topZ: [z - 0.16, z - 0.02],
      tones: [dark, light, white],
    });
    mesh.mirrored({
      x: [x - 0.07, x + 0.07],
      y: [y - 0.14, y + height],
      z: [z - 0.2, z],
      topX: top,
      topZ: [z - 0.28, z - 0.16],
      tones: [dark, dark, white],
    });
  }
};

/** The outer edge of a side fin, from the front to the rear: z and x. The step in the rear part is a chip in the ice. */
const SIDE_FIN_FRONT = [
  [0.72, 0.96],
  [0.33, 1.35],
  [-0.1, 1.62],
] as const;
const SIDE_FIN_REAR = [
  [-0.1, 1.62],
  [-0.32, 1.75],
  [-0.37, 1.65],
  [-0.68, 1.86],
] as const;

/**
 * The two side fins of Frost, below the gills and between the wheels: flat, swept back, and lower at the tip. The two
 * sides are one shell, and its middle is inside the body.
 * AIDEV-NOTE: The tips are wider than the wheels, so the collision `shell` in the truck data does not include them.
 */
const addFrostSideFins = (
  mesh: MeshBuilder,
  front: string,
  rear: string,
  edge: string
): void => {
  const inner = 0.9;
  const section = ([z, x]: readonly [number, number]): Section => {
    const drop = (at: number): number => 0.04 - (at - 0.9) * 0.22;
    return {
      z,
      outline: [
        [inner, drop(inner) - 0.14],
        [x, drop(x) - 0.08],
        [x, drop(x) + 0.08],
        [inner, drop(inner) + 0.14],
      ],
    };
  };
  mesh.shell({
    sections: SIDE_FIN_FRONT.map(section),
    strips: [rear, edge, front],
    top: front,
  });
  const sections = SIDE_FIN_REAR.map(section);
  mesh.shell({ sections, strips: [rear, edge, rear], top: rear });
  mesh.cap(sections[sections.length - 1], edge, -1);
};

/** A small upright tail fin of ice at the rear end of the box, with one hard edge between its two faces. */
const addFrostTailFin = (
  mesh: MeshBuilder,
  front: string,
  rear: string,
  edge: string
): void => {
  const section = (z: number, low: number, y: number, half: number) => ({
    z,
    outline: [
      [half, low],
      [Math.min(half, 0.08), y],
    ] as const,
  });
  const middle = section(-2.5, 0.8, 1.4, 0.14);
  mesh.shell({
    sections: [section(-2.2, 0.8, 1.02, 0.08), middle],
    strips: [front],
    top: edge,
  });
  mesh.shell({
    sections: [
      middle,
      section(-2.68, 0.86, 1.66, 0.1),
      section(-2.84, 1.4, 1.66, 0.08),
    ],
    strips: [rear],
    top: edge,
  });
};

/** Three thick, slanted gills on each side. `margin` moves the glow out of the dark gills. */
export const addFrostGills = (
  mesh: MeshBuilder,
  tones: Tones,
  margin = 0
): void => {
  for (const z of [-0.42, -0.08, 0.26]) {
    mesh.mirrored({
      x: [1.0, 1.04 + margin],
      y: [0.14, 0.58],
      z: [z, z + 0.16],
      topZ: [z - 0.14, z + 0.02],
      tones,
    });
  }
};

/** Frost tail lights: a row of icicles that hang from one line on each side. */
export const addFrostTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  mesh.mirrored({ x: [0.3, 0.86], y: [0.64, 0.7], z, tones });
  for (const [x, low] of [
    [0.36, 0.42],
    [0.5, 0.3],
    [0.64, 0.46],
    [0.78, 0.34],
  ] as const) {
    mesh.mirrored({
      x: [x - 0.01, x + 0.01],
      y: [low, 0.64],
      z,
      topX: [x - 0.05, x + 0.05],
      tones,
    });
  }
};
