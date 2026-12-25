import { type BufferGeometry, Matrix4 } from "three";

import { disc, flat } from "./junkburner-geometry";
import {
  type BodySize,
  createScaledBuilder,
  MeshBuilder,
  type Point,
  type Tones,
} from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";
import { type TruckTones } from "./truck-tones";

/** The start of the four pipes on each side, from the front to the rear. In model meters. */
const PIPE_Z = [0.82, 0.46, 0.1, -0.26] as const;
const PIPE_RADIUS = 0.09;
const PIPE_TOP = { x: 1.02, y: 0.32 };
const PIPE_END = { x: 1.28, y: -0.22, back: 0.34 };
/** The ends of the left pipes. The flames start here. */
export const V8_PIPE_ENDS: readonly Point[] = PIPE_Z.map(
  (z) => [PIPE_END.x, PIPE_END.y, z - PIPE_END.back] as const
);
/** The flames go out to the side and to the rear. In rad from the rear. */
export const V8_FLAME_TURN_RAD = 0.85;
/** The middle of the blower. The smoke of the engine starts here. */
export const V8_BLOWER: Point = [0, 1.5, 1.6];
const BLOWER = { x: 0.33, y: [1.0, 1.32], z: [1.2, 2.0] } as const;
const BLOWER_RIBS = [1.26, 1.48, 1.7, 1.92] as const;
/** The red band around the tail. The side map continues it. */
const BAND_Z = [-2.18, -1.82] as const;
const LAMPS = [0.44, 0.76] as const;
const LAMP_Y = 0.32;
/** The large spare tire on the tail. It has the axle along X. */
const SPARE = { y: 1.26, z: -1.72, radius: 0.64, half: 0.27 } as const;
const SPARE_BLOCKS = 9;
const SPARE_SPOKES = 5;

/** A tire with a red ring in the rim and a red strap around the tread. */
const addSpare = (
  mesh: MeshBuilder,
  { ink, navy, chrome, blood }: Ramps
): void => {
  const { y, z, radius, half } = SPARE;
  const outer = mesh.transform.clone();
  const center = outer.clone().multiply(new Matrix4().makeTranslation(0, y, z));
  mesh.transform.copy(center);
  mesh.lathe([
    [-half + 0.03, 0, chrome[0]],
    [-half + 0.03, radius * 0.22, ink[0]],
    [-half + 0.03, radius * 0.42, blood[2]],
    [-half, radius * 0.58, ink[0]],
    [-half, radius * 0.88, ink[0]],
    [half, radius * 0.88, ink[0]],
    [half, radius * 0.58, blood[2]],
    [half - 0.03, radius * 0.42, ink[0]],
    [half - 0.03, radius * 0.22, chrome[0]],
    [half - 0.03, 0, chrome[0]],
  ]);
  const turn = new Matrix4();
  // Five chrome spokes over the red ring, and a short white mark on the tire at each spoke
  for (let i = 0; i < SPARE_SPOKES; i++) {
    const angle = (i / SPARE_SPOKES) * Math.PI * 2;
    mesh.transform.copy(center).multiply(turn.makeRotationX(angle));
    mesh.mirrored({
      x: [half - 0.04, half],
      y: [radius * 0.18, radius * 0.56],
      z: [-0.05, 0.05],
      tones: [navy[2], chrome[0], chrome[1]],
    });
    mesh.mirrored({
      x: [half - 0.02, half + 0.02],
      y: [radius * 0.66, radius * 0.76],
      z: [-0.08, 0.08],
      tones: flat(chrome[0]),
    });
  }
  for (let i = 0; i < SPARE_BLOCKS; i++) {
    const angle = (i / SPARE_BLOCKS) * Math.PI * 2;
    mesh.transform.copy(center).multiply(turn.makeRotationX(angle));
    mesh.block({
      x: [-half - 0.02, half + 0.02],
      y: [radius * 0.8, radius],
      z: [-0.13, 0.13],
      tones: [ink[0], navy[1], navy[1]],
    });
  }
  mesh.transform.copy(center);
  mesh.lathe([
    [-0.09, radius * 0.8, blood[1]],
    [-0.09, radius + 0.04, blood[2]],
    [0.09, radius + 0.04, blood[1]],
    [0.09, radius * 0.8, blood[1]],
  ]);
  mesh.transform.copy(outer);
};

/** The wide, dark mouth with a chrome frame, four round lamps and the bull bar in front of it. */
const addNose = (
  mesh: MeshBuilder,
  { chrome }: TruckTones,
  { bone, ink, navy }: Ramps
): void => {
  mesh.block({
    x: [-0.98, 0.98],
    y: [0.02, 0.62],
    z: [2.2, 2.44],
    tones: flat(ink[0]),
  });
  for (const y of [0.22, 0.4]) {
    mesh.block({
      x: [-0.28, 0.28],
      y: [y - 0.035, y + 0.035],
      z: [2.44, 2.47],
      tones: flat(navy[1]),
    });
  }
  for (const y of [0.04, 0.6]) {
    mesh.block({
      x: [-1.04, 1.04],
      y: [y - 0.045, y + 0.045],
      z: [2.4, 2.52],
      tones: chrome,
    });
  }
  mesh.mirrored({
    x: [0.96, 1.05],
    y: [0, 0.64],
    z: [2.4, 2.52],
    tones: chrome,
  });
  for (const x of LAMPS) {
    for (const side of [1, -1]) {
      disc(mesh, [side * x, LAMP_Y, 2.48], 0.15, 0.05, bone[0], chrome[0]);
    }
  }
  // The dark lower lip
  mesh.block({
    x: [-0.9, 0.9],
    y: [-0.3, -0.02],
    z: [2.1, 2.4],
    topZ: [2.1, 2.5],
    tones: flat(ink[0]),
  });
  const z = 2.82;
  mesh.tube([-1.06, -0.08, z], [1.06, -0.08, z], 0.06, chrome);
  mesh.mirroredTube([0.56, -0.08, z], [0.3, 0.36, z], 0.06, chrome);
  mesh.tube([-0.34, 0.36, z], [0.34, 0.36, z], 0.06, chrome);
  mesh.mirroredTube([0.56, -0.08, z], [0.56, -0.14, 2.3], 0.06, chrome);
};

/** The static parts: the nose, the side pipes, the short tail with its red band, and the spare tire. */
export const addV8Body = (
  mesh: MeshBuilder,
  tones: TruckTones,
  ramps: Ramps
): void => {
  const { body, chrome } = tones;
  const { blood } = ramps;
  addNose(mesh, tones, ramps);
  for (const z of PIPE_Z) {
    mesh.mirroredTube(
      [0.8, PIPE_TOP.y + 0.08, z + 0.12],
      [PIPE_TOP.x, PIPE_TOP.y, z],
      PIPE_RADIUS,
      chrome
    );
    mesh.mirroredTube(
      [PIPE_TOP.x, PIPE_TOP.y + 0.03, z],
      [PIPE_END.x, PIPE_END.y, z - PIPE_END.back],
      PIPE_RADIUS,
      chrome
    );
  }
  // The cover of the trunk with a short lip
  mesh.block({
    x: [-0.88, 0.88],
    y: [0.7, 0.84],
    z: [-2.36, -0.74],
    topX: [-0.84, 0.84],
    tones: body,
  });
  mesh.block({
    x: [-0.88, 0.88],
    y: [0.82, 0.92],
    z: [-2.44, -2.24],
    topZ: [-2.44, -2.34],
    tones: body,
  });
  // The two red stripes of the hood and the roof (`v8-truck.json`) continue on the cover.
  mesh.mirrored({
    x: [0.44, 0.62],
    y: [0.8, 0.86],
    z: [-2.24, -0.9],
    tones: flat(blood[2]),
  });
  mesh.block({
    x: [-0.89, 0.89],
    y: [0.72, 0.87],
    z: [BAND_Z[0], BAND_Z[1]],
    topX: [-0.85, 0.85],
    tones: [blood[0], blood[1], blood[2]],
  });
  addSpare(mesh, ramps);
  // The steel holder of the spare tire, with a bolt at each end
  mesh.mirrored({
    x: [0.29, 0.36],
    y: [0.82, 0.98],
    z: [-2.12, -1.32],
    topZ: [-1.92, -1.52],
    tones: chrome,
  });
  for (const z of [-2.0, -1.44]) {
    mesh.mirrored({
      x: [0.35, 0.38],
      y: [0.86, 0.91],
      z: [z - 0.03, z + 0.03],
      tones: flat(ramps.ink[0]),
    });
  }
  // The rear bumper is a loop of tubes with two brackets. `addBumpers` makes the lower tube.
  mesh.tube([-0.98, 0.28, -2.52], [0.98, 0.28, -2.52], 0.05, chrome);
  mesh.mirroredTube([0.98, 0.28, -2.52], [1.0, 0.04, -2.3], 0.05, chrome);
  mesh.mirroredTube([0.32, 0.3, -2.54], [0.32, 0.02, -2.5], 0.07, chrome);
};

/** One wide light panel over the full tail. */
export const addV8Tail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  mesh.block({ x: [-0.72, 0.72], y: [0.42, 0.6], z, tones });
};

/** The bare engine: the block, the blower, the scoop with three round intakes, and the belt. The rig shakes it. */
export const createV8EngineGeometry = (
  size: BodySize,
  { chrome, navy, ink, blood, hazard, brown }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const metal: Tones = [navy[1], chrome[0], chrome[1]];
  mesh.block({
    x: [-0.3, 0.3],
    y: [0.64, 1.0],
    z: [1.12, 2.08],
    tones: flat(ink[0]),
  });
  // The cylinder banks with red covers
  mesh.mirrored({
    x: [0.24, 0.6],
    y: [0.7, 0.92],
    z: [1.12, 2.08],
    topX: [0.2, 0.52],
    tones: metal,
  });
  mesh.mirrored({
    x: [0.34, 0.54],
    y: [0.9, 1.04],
    z: [1.18, 2.02],
    topX: [0.36, 0.48],
    tones: [blood[0], blood[1], blood[2]],
  });
  // Dark gaps between the four cylinders
  for (const gap of [1.36, 1.6, 1.84]) {
    mesh.mirrored({
      x: [0.5, 0.615],
      y: [0.7, 0.9],
      z: [gap - 0.03, gap + 0.03],
      topX: [0.42, 0.54],
      tones: flat(ink[0]),
    });
  }
  // Each red cover has a chrome rail with dark bolts, and four ignition wires that go to the block.
  mesh.mirrored({
    x: [0.39, 0.45],
    y: [1.03, 1.06],
    z: [1.22, 1.98],
    tones: flat(chrome[1]),
  });
  for (const cylinder of [1.24, 1.48, 1.72, 1.96]) {
    mesh.mirrored({
      x: [0.385, 0.455],
      y: [1.05, 1.075],
      z: [cylinder - 0.03, cylinder + 0.03],
      tones: flat(ink[0]),
    });
    mesh.mirroredTube(
      [0.57, 0.82, cylinder],
      [0.55, 1.0, cylinder],
      0.025,
      flat(hazard[0])
    );
    mesh.mirroredTube(
      [0.55, 1.0, cylinder],
      [0.3, 1.1, cylinder],
      0.025,
      flat(hazard[0])
    );
  }
  const { x, y, z } = BLOWER;
  mesh.block({ x: [-x, x], y, z, tones: [ink[0], navy[1], navy[1]] });
  // The front plate of the blower with four bolts
  mesh.block({
    x: [-x, x],
    y: [y[0] + 0.02, y[1]],
    z: [2.0, 2.03],
    tones: flat(chrome[0]),
  });
  mesh.mirrored({
    x: [x - 0.08, x - 0.03],
    y: [y[1] - 0.08, y[1] - 0.03],
    z: [2.03, 2.05],
    tones: flat(ink[0]),
  });
  mesh.mirrored({
    x: [x - 0.08, x - 0.03],
    y: [y[0] + 0.05, y[0] + 0.1],
    z: [2.03, 2.05],
    tones: flat(ink[0]),
  });
  for (const rib of BLOWER_RIBS) {
    mesh.block({
      x: [-x - 0.05, x + 0.05],
      y: [y[0] + 0.02, y[1] + 0.03],
      z: [rib - 0.06, rib + 0.06],
      tones: metal,
    });
  }
  // A narrow, dark neck keeps the scoop apart from the blower.
  mesh.block({
    x: [-0.24, 0.24],
    y: [1.32, 1.44],
    z: [1.3, 1.9],
    tones: flat(ink[0]),
  });
  mesh.block({
    x: [-0.58, 0.58],
    y: [1.42, 1.72],
    z: [1.26, 1.72],
    topX: [-0.5, 0.5],
    topZ: [1.42, 1.72],
    tones: metal,
  });
  // Dark seams between the three channels of the scoop, and a red band at its rear
  for (const seam of [-0.2, 0.2]) {
    mesh.block({
      x: [seam - 0.02, seam + 0.02],
      y: [1.7, 1.73],
      z: [1.42, 1.72],
      tones: flat(navy[1]),
    });
  }
  mesh.block({
    x: [-0.515, 0.515],
    y: [1.68, 1.73],
    z: [1.42, 1.5],
    tones: [blood[0], blood[1], blood[2]],
  });
  // The three round intakes, each one with a red flap on a chrome axle
  for (const hole of [-0.4, 0, 0.4]) {
    disc(mesh, [hole, 1.6, 1.88], 0.2, 0.24, ink[0], chrome[1]);
    mesh.block({
      x: [hole - 0.12, hole + 0.12],
      y: [1.57, 1.63],
      z: [2.12, 2.14],
      tones: flat(blood[1]),
    });
    mesh.block({
      x: [hole - 0.02, hole + 0.02],
      y: [1.48, 1.72],
      z: [2.12, 2.145],
      tones: flat(chrome[0]),
    });
  }
  // A copper fuel pipe on each side, from the blower to the scoop
  mesh.mirroredTube([0.4, 1.16, 1.36], [0.44, 1.44, 1.36], 0.03, [
    brown[1],
    brown[2],
    brown[3],
  ]);
  // The belt from the lower wheel to the large nose of the blower
  mesh.block({
    x: [-0.15, 0.15],
    y: [0.8, 1.16],
    z: [2.08, 2.18],
    tones: flat(ink[0]),
  });
  // Light teeth on the belt
  for (const tooth of [0.92, 0.98, 1.04]) {
    mesh.block({
      x: [-0.13, 0.13],
      y: [tooth - 0.01, tooth + 0.01],
      z: [2.18, 2.19],
      tones: flat(navy[2]),
    });
  }
  disc(mesh, [0, 0.82, 2.16], 0.15, 0.06, chrome[0], ink[0]);
  disc(mesh, [0, 1.16, 2.14], 0.17, 0.16, ink[0], chrome[1]);
  disc(mesh, [0, 1.16, 2.3], 0.06, 0.02, blood[2], blood[2]);
  return mesh.build();
};

/** The hot ribs of the blower in the power. */
export const createV8GlowGeometry = (
  size: BodySize,
  atlas: PaintAtlas,
  color: string
): BufferGeometry => {
  const mesh = createScaledBuilder(atlas, size);
  const { x, y } = BLOWER;
  for (const rib of BLOWER_RIBS) {
    mesh.block({
      x: [-x - 0.07, x + 0.07],
      y: [y[0], y[1] + 0.02],
      z: [rib - 0.07, rib + 0.07],
      tones: flat(color),
    });
  }
  return mesh.build();
};

/** The flame of one pipe: 1 m from z = 0 to the rear. */
export const createV8FlameGeometry = (
  { volt, hazard }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = new MeshBuilder(atlas);
  const steps = [
    { from: 0, to: 0.3, half: 0.1, color: volt[1] },
    { from: 0.3, to: 0.66, half: 0.15, color: hazard[1] },
    { from: 0.66, to: 1, half: 0.08, color: hazard[0] },
  ];
  for (const { from, to, half, color } of steps) {
    mesh.block({
      x: [-half, half],
      y: [-half, half],
      z: [-to, -from],
      tones: flat(color),
    });
  }
  return mesh.build();
};
