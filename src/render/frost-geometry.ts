import {
  type MeshBuilder,
  range,
  type Section,
  type Tones,
} from "./mesh-builder";
import { type TruckTones } from "./truck-tones";

// AIDEV-NOTE: Frost is an original ice shark. Do not copy the head, the teeth or the fins of a real shark truck.

/** Frost: a long, low snout with a jaw of icicles and narrow ice eyes. */
export const addFrostJaw = (mesh: MeshBuilder, tones: TruckTones): void => {
  // The snout goes forward and down
  mesh.block({
    x: [-0.86, 0.86],
    y: [0.24, 0.72],
    z: [2.2, 3.02],
    topX: [-0.74, 0.74],
    topZ: [2.2, 2.84],
    topFrontY: 0.36,
    tones: tones.body,
  });
  // The lower jaw, a frozen ram
  mesh.block({
    x: [-0.96, 0.96],
    y: [-0.24, 0.02],
    z: [2.24, 2.9],
    topX: [-0.9, 0.9],
    tones: tones.chrome,
  });
  // The dark mouth
  mesh.block({
    x: [-0.8, 0.8],
    y: [0.02, 0.24],
    z: [2.24, 2.82],
    tones: tones.frame,
  });
  // Icicle teeth: the upper ones point down, the lower ones point up
  for (let i = 0; i < 6; i++) {
    const x = -0.62 + i * 0.248;
    mesh.block({
      x: [x - 0.01, x + 0.01],
      y: [0.05, 0.25],
      z: [2.8, 2.84],
      topX: [x - 0.07, x + 0.07],
      tones: tones.lamp,
    });
    const lower = x + 0.124;
    if (i < 5) {
      mesh.block({
        x: [lower - 0.06, lower + 0.06],
        y: [0.01, 0.15],
        z: [2.74, 2.78],
        topX: [lower - 0.01, lower + 0.01],
        tones: tones.lamp,
      });
    }
  }
  // Narrow ice eyes at the top of the snout
  mesh.mirrored({
    x: [0.46, 0.72],
    y: [0.6, 0.66],
    z: [2.44, 2.56],
    topX: [0.5, 0.7],
    tones: tones.lamp,
  });
};

/** A closed, streamlined box over the bed, with a dark side window. Frost and Mammoth have it. */
export const addClosedBed = (mesh: MeshBuilder, tones: TruckTones): void => {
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
    strips: [tones.body[1], tones.body[2]],
    top: tones.body[2],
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

/** Frost: the closed box, a crystal dorsal fin and frost cracks on the doors. */
export const addFrostCrystals = (
  mesh: MeshBuilder,
  tones: TruckTones
): void => {
  addClosedBed(mesh, tones);
  // AIDEV-NOTE: The fin is higher than the roof, so the collision `shell` in the truck data does not include its top.
  // A big dorsal fin on the box, swept back: flat faces like an ice shard
  mesh.block({
    x: [-0.1, 0.1],
    y: [1.2, 2.3],
    z: [-2.1, -0.7],
    topX: [-0.02, 0.02],
    topZ: [-2.34, -2.04],
    tones: tones.glow,
  });
  mesh.mirrored({
    x: [0.1, 0.24],
    y: [1.2, 1.72],
    z: [-1.9, -1.1],
    topX: [0.1, 0.14],
    topZ: [-2.0, -1.8],
    tones: tones.neon,
  });
  // Three frost cracks on each door, from slanted thin blocks
  for (const [z, slant] of [
    [-0.4, 0.16],
    [-0.1, -0.12],
    [0.2, 0.14],
  ] as const) {
    mesh.mirrored({
      x: [1.0, 1.04],
      y: [0.2, 0.52],
      z: [z, z + 0.05],
      topZ: [z + slant, z + slant + 0.05],
      tones: tones.neon,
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
