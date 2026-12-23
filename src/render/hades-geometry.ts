import { type BufferGeometry, Matrix4 } from "three";

import { alongZ } from "./junkburner-geometry";
import {
  type BodySize,
  MeshBuilder,
  MODEL_HALF_SIZE,
  type Point,
  type Tones,
} from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";
import { type TruckTones } from "./truck-tones";

// AIDEV-NOTE: Hades is an original design: a truck of cast metal, hot at the nose and cold at the tail. It carries a
// ladle of molten metal in the bed, and two pipes on each side leave the body behind the cab and bend up.

const PIPE_X = 1.24;
const PIPE_RADIUS = 0.1;
/** The height of the open ends, and the z of the front and the rear pipe there. In model meters. */
const PIPE_TOP = 1.72;
const PIPE_TOP_Z = [-0.72, -1.06] as const;
/** The middle between the two open ends of the left side. The smoke starts here. */
export const HADES_EXHAUST: Point = [
  PIPE_X,
  PIPE_TOP + 0.1,
  (PIPE_TOP_Z[0] + PIPE_TOP_Z[1]) / 2,
];
/** The flames lean back from the pipes by this angle. */
export const HADES_FLAME_LEAN_RAD = 0.35;

const LADLE_Z = -1.6;
const MOLTEN_Y = 1.22;
const GRILLE_Y = [0.12, 0.6] as const;
const GRILLE_GAPS = 5;
const GRILLE_PITCH = 0.25;

/** The body tones of each part: hot metal in front, a dark red cabin, and an iron bed. */
export const createHadesZones = (
  tones: TruckTones,
  { blood, hazard, ink, brown }: Ramps
): { front: TruckTones; cabin: TruckTones; bed: TruckTones } => ({
  front: { ...tones, body: [blood[0], hazard[0], hazard[1]] },
  cabin: tones,
  bed: { ...tones, body: [ink[0], brown[0], blood[0]] },
});

const gapX = (index: number): number =>
  (index - (GRILLE_GAPS - 1) / 2) * GRILLE_PITCH;

/** Firebox grille, cast bumper, lamps, roof plate, side pipes, cooling fins, and the ladle with its spout. */
export const addHadesBody = (
  mesh: MeshBuilder,
  tones: TruckTones,
  { ink, brown, blood, hazard, volt }: Ramps
): void => {
  // AIDEV-NOTE: The iron is brown and red. `navy` and `chrome` become blue and violet in the palettes of the arenas.
  const iron: Tones = [ink[0], brown[0], brown[1]];
  const hotIron: Tones = [ink[0], blood[0], hazard[0]];
  const copper: Tones = [blood[0], hazard[0], brown[3]];
  const hot: Tones = [hazard[0], hazard[1], volt[0]];

  // Firebox: an iron frame, and five glowing gaps with iron between them
  mesh.block({
    x: [-0.76, 0.76],
    y: [0.02, 0.7],
    z: [2.3, 2.44],
    topX: [-0.7, 0.7],
    tones: iron,
  });
  for (let i = 0; i < GRILLE_GAPS; i++) {
    const x = gapX(i);
    mesh.block({
      x: [x - 0.08, x + 0.08],
      y: GRILLE_Y,
      z: [2.43, 2.46],
      tones: [hazard[1], volt[0], volt[0]],
    });
  }
  // Cast bumper, on two arms
  mesh.block({
    x: [-0.85, 0.85],
    y: [-0.3, 0],
    z: [2.5, 2.8],
    topZ: [2.5, 2.72],
    tones: hotIron,
  });
  mesh.mirrored({
    x: [0.4, 0.58],
    y: [-0.22, -0.06],
    z: [2.1, 2.5],
    tones: tones.frame,
  });
  mesh.mirrored({
    x: [0.6, 0.78],
    y: [-0.22, -0.08],
    z: [2.79, 2.83],
    tones: [volt[0], volt[1], volt[1]],
  });

  // Heat shield above the roof, on four short feet
  mesh.block({
    x: [-0.65, 0.65],
    y: [1.58, 1.7],
    z: [-0.62, 0.52],
    topX: [-0.6, 0.6],
    topZ: [-0.58, 0.44],
    tones: hotIron,
  });
  for (const z of [-0.36, 0.2]) {
    mesh.mirrored({
      x: [0.4, 0.5],
      y: [1.42, 1.58],
      z: [z, z + 0.1],
      tones: tones.frame,
    });
  }

  // Four round lamps on the front edge of the heat shield, with the color of the bumper lamps
  mesh.block({
    x: [-0.62, 0.62],
    y: [1.68, 1.77],
    z: [0.24, 0.42],
    tones: iron,
  });
  for (const x of [-0.48, -0.16, 0.16, 0.48]) {
    alongZ(mesh, [x, 1.87, 0.36], () => {
      mesh.lathe([
        [-0.14, 0, ink[0]],
        [-0.14, 0.09, brown[1]],
        [0, 0.15, brown[2]],
        [0.12, 0.15, ink[0]],
        [0.12, 0.12, volt[1]],
        [0.14, 0, volt[1]],
      ]);
    });
  }

  // Side pipes: out of the side, back, and up behind the cab
  // AIDEV-NOTE: The pipes stand out of the skirt (x 1.14), and in front of the rear tire at its highest position.
  for (const [i, topZ] of PIPE_TOP_Z.entries()) {
    const back = -i * 0.32;
    const y = -0.02 - i * 0.16;
    const path: Point[] = [
      [0.95, y, back + 0.22],
      [PIPE_X, y, back + 0.02],
      [PIPE_X, y + 0.04, back - 0.2],
      [PIPE_X, y + 0.24, back - 0.38],
      [PIPE_X, 1.3, topZ + 0.06],
    ];
    for (let p = 0; p < path.length - 1; p++) {
      mesh.mirroredTube(path[p], path[p + 1], PIPE_RADIUS, copper);
    }
    // The end is hot: a red part, an iron collar, and an orange disc in the dark opening
    mesh.mirroredTube(path[4], [PIPE_X, PIPE_TOP, topZ], PIPE_RADIUS, [
      blood[0],
      hazard[0],
      hazard[0],
    ]);
    mesh.mirrored({
      x: [PIPE_X - 0.14, PIPE_X + 0.14],
      y: [PIPE_TOP - 0.06, PIPE_TOP + 0.06],
      z: [topZ - 0.14, topZ + 0.14],
      tones: [ink[0], brown[2], ink[0]],
    });
    mesh.mirrored({
      x: [PIPE_X - 0.07, PIPE_X + 0.07],
      y: [PIPE_TOP + 0.05, PIPE_TOP + 0.075],
      z: [topZ - 0.07, topZ + 0.07],
      tones: hot,
    });
  }

  // Cooling fins on the shoulders of the bed
  for (let i = 0; i < 4; i++) {
    const z = -1.36 - i * 0.26;
    mesh.mirrored({
      x: [0.94, 1.24],
      y: [0.4, 0.9],
      z: [z - 0.06, z + 0.06],
      topX: [0.94, 1.12],
      tones: hotIron,
    });
  }

  // Ladle: an iron pot with a rim, and molten metal, hottest in the center. The lathe turns around X, so turn it up.
  const outer = mesh.transform.clone();
  mesh.transform
    .multiply(new Matrix4().makeTranslation(0, 0, LADLE_Z))
    .multiply(new Matrix4().makeRotationZ(Math.PI / 2));
  mesh.lathe([
    [0.42, 0, ink[0]],
    [0.42, 0.44, brown[1]],
    [1.12, 0.54, hazard[0]],
    [1.12, 0.6, hazard[0]],
    [1.3, 0.6, brown[3]],
    [1.3, 0.5, ink[0]],
    [MOLTEN_Y, 0.48, hazard[1]],
    [MOLTEN_Y, 0.32, volt[0]],
    [MOLTEN_Y, 0, volt[0]],
  ]);
  mesh.transform.copy(outer);
  // The posts that carry the ladle
  mesh.mirrored({
    x: [0.6, 0.78],
    y: [0.4, 1.42],
    z: [LADLE_Z - 0.1, LADLE_Z + 0.1],
    tones: iron,
  });
  // Spout over the tailgate, with a run of molten metal
  mesh.block({
    x: [-0.2, 0.2],
    y: [0.8, 0.94],
    z: [-2.56, -2.1],
    tones: iron,
  });
  mesh.block({
    x: [-0.1, 0.1],
    y: [0.93, 0.97],
    z: [-2.58, -2.1],
    tones: hot,
  });
};

/** Hades tail lights: a tall slot on each side, like the gap of a stove door. */
export const addHadesTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  mesh.mirrored({ x: [0.54, 0.7], y: [0.26, 0.68], z, tones });
};

/** An empty mesh with the scale of the body, in model meters. */
const createModelMesh = (size: BodySize, atlas: PaintAtlas): MeshBuilder => {
  const mesh = new MeshBuilder(atlas);
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    size.halfLength / MODEL_HALF_SIZE.z
  );
  return mesh;
};

/** The bright heart of the firebox and of the molten metal. The view pulses it. */
export const createHadesGlowGeometry = (
  size: BodySize,
  { volt }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createModelMesh(size, atlas);
  const tones: Tones = [volt[1], volt[1], volt[1]];
  for (let i = 0; i < GRILLE_GAPS; i++) {
    const x = gapX(i);
    mesh.block({
      x: [x - 0.06, x + 0.06],
      y: [GRILLE_Y[0], 0.36],
      z: [2.465, 2.475],
      tones,
    });
  }
  mesh.block({
    x: [-0.2, 0.2],
    y: [MOLTEN_Y + 0.01, MOLTEN_Y + 0.02],
    z: [LADLE_Z - 0.2, LADLE_Z + 0.2],
    tones,
  });
  return mesh.build();
};

/** The parts that heat up one after the other in the telegraph of Ignite, from the nose to the tail. */
export const HADES_HEAT_STEPS = 4;

/** One heat part: 0 the grille, 1 slots in the hood, 2 lines on the cabin, 3 the ladle, the spout and the fins. */
export const createHadesHeatGeometry = (
  size: BodySize,
  { hazard, volt }: Ramps,
  atlas: PaintAtlas,
  step: number
): BufferGeometry => {
  const mesh = createModelMesh(size, atlas);
  const hot: Tones = [hazard[1], volt[0], volt[1]];
  const white: Tones = [volt[1], volt[1], volt[1]];
  if (step === 0) {
    for (let i = 0; i < GRILLE_GAPS; i++) {
      const x = gapX(i);
      mesh.block({
        x: [x - 0.09, x + 0.09],
        y: GRILLE_Y,
        z: [2.465, 2.5],
        tones: white,
      });
    }
  }
  if (step === 1) {
    for (const z of [1.15, 1.42, 1.69, 1.96]) {
      mesh.mirrored({
        x: [0.34, 0.74],
        y: [0.6, 0.83],
        z: [z, z + 0.12],
        tones: hot,
      });
    }
  }
  if (step === 2) {
    // The edges of the heat shield, and a line on each door
    mesh.mirrored({
      x: [0.58, 0.68],
      y: [1.62, 1.72],
      z: [-0.64, 0.54],
      tones: hot,
    });
    mesh.mirrored({
      x: [0.96, 1.05],
      y: [0.66, 0.74],
      z: [-0.6, 0.6],
      tones: hot,
    });
  }
  if (step === 3) {
    for (const [x, z] of [
      [0.42, 0.18],
      [0.32, 0.32],
      [0.18, 0.42],
    ]) {
      mesh.block({
        x: [-x, x],
        y: [MOLTEN_Y, MOLTEN_Y + 0.03],
        z: [LADLE_Z - z, LADLE_Z + z],
        tones: white,
      });
    }
    mesh.block({
      x: [-0.14, 0.14],
      y: [0.94, 1],
      z: [-2.6, -2.1],
      tones: white,
    });
    for (let i = 0; i < 4; i++) {
      const z = -1.36 - i * 0.26;
      mesh.mirrored({
        x: [0.96, 1.26],
        y: [0.5, 0.93],
        z: [z - 0.04, z + 0.04],
        topX: [0.96, 1.14],
        tones: hot,
      });
    }
  }
  return mesh.build();
};

/** Dark red plates in the grille gaps. They show in the cooldown of Ignite. */
export const createHadesColdGrilleGeometry = (
  size: BodySize,
  { blood }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createModelMesh(size, atlas);
  for (let i = 0; i < GRILLE_GAPS; i++) {
    const x = gapX(i);
    mesh.block({
      x: [x - 0.09, x + 0.09],
      y: GRILLE_Y,
      z: [2.462, 2.48],
      tones: [blood[0], blood[0], blood[0]],
    });
  }
  return mesh.build();
};

/** The boost flames of the four pipes, 1 m along -Z. The view turns them up and moves them to `HADES_EXHAUST`. */
export const createHadesFlameGeometry = (
  size: BodySize,
  { hazard, volt, blood }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = new MeshBuilder(atlas);
  const x = (PIPE_X * size.halfWidth) / MODEL_HALF_SIZE.x;
  const half = (PIPE_TOP_Z[0] - PIPE_TOP_Z[1]) / 2;
  // Blocks with clear steps, as in `createFlameGeometry`. The last one is a separate spark.
  const steps = [
    { from: 0, to: 0.25, radius: 0.1, color: volt[1] },
    { from: 0.25, to: 0.5, radius: 0.15, color: volt[0] },
    { from: 0.5, to: 0.74, radius: 0.1, color: hazard[1] },
    { from: 0.86, to: 1, radius: 0.06, color: blood[2] },
  ];
  for (const { from, to, radius, color } of steps) {
    for (const y of [-half, half]) {
      mesh.mirrored({
        x: [x - radius, x + radius],
        y: [y - radius, y + radius],
        z: [-to, -from],
        tones: [color, color, color],
      });
    }
  }
  return mesh.build();
};
