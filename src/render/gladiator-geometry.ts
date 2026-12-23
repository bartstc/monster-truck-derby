import { type BufferGeometry, Matrix4, Vector3 } from "three";

import { flat, turned } from "./junkburner-geometry";
import { MeshBuilder, type Section, type Tones } from "./mesh-builder";
import { dim, type PaintAtlas, type Ramps } from "./paint-map";

/** Gladiator: the share of the light `volt` for a dull bronze. */
const BRONZE = 0.3;

/** One cut through the coupe: the sill, the side, the belt line below the windows, the edge of the roof and the top. */
const coupe = (
  z: number,
  half: number,
  roof: number,
  top: number,
  belt = 0.76
): Section => ({
  z,
  outline: [
    [half * 0.92, -0.2],
    [half, Math.min(0.12, top - 0.24)],
    [half * 0.97, Math.min(belt - 0.12, top - 0.16)],
    [Math.max(roof, half * 0.88), Math.min(belt, top - 0.1)],
    [roof, top - 0.08],
    [roof * 0.62, top],
  ],
});

/** A narrow cowl, a tall round cabin and a tail that goes down in a curve. */
const COUPE_SECTIONS: readonly Section[] = [
  coupe(0.27, 0.6, 0.42, 0.9),
  coupe(-0.05, 0.74, 0.52, 0.95),
  coupe(-0.31, 0.82, 0.56, 1.42),
  coupe(-0.63, 0.85, 0.6, 1.52),
  coupe(-1.07, 0.85, 0.59, 1.5),
  coupe(-1.34, 0.84, 0.53, 1.36),
  coupe(-1.52, 0.82, 0.5, 1.04),
  coupe(-1.85, 0.76, 0.46, 0.86),
  coupe(-2.12, 0.66, 0.4, 0.58),
  coupe(-2.34, 0.54, 0.32, 0.22),
];

/** The iron, the rust and the bronze. Rust is brown with an area of dark red. */
export const gladiatorColors = (ramps: Ramps) => {
  const { ink, chrome, brown, blood, volt } = ramps;
  const iron: Tones = [ink[0], dim(chrome[0], 0.14), dim(chrome[0], 0.2)];
  const plate: Tones = [ink[0], dim(chrome[0], 0.2), dim(chrome[0], 0.22)];
  const rust: Tones = [brown[0], dim(brown[1], 0.86), brown[1]];
  const red: Tones = [ink[0], blood[0], blood[0]];
  const bronze: Tones = [
    dim(volt[0], 0.16),
    dim(volt[0], BRONZE),
    dim(volt[0], 0.38),
  ];
  return { black: flat(ink[0]), iron, plate, rust, red, bronze };
};
type Colors = ReturnType<typeof gladiatorColors>;

const addChassis = (mesh: MeshBuilder, { black, iron }: Colors): void => {
  mesh.mirrored({
    x: [0.28, 0.46],
    y: [-0.4, -0.16],
    z: [-2.3, 2.3],
    tones: iron,
  });
  mesh.block({
    x: [-0.55, 0.55],
    y: [-0.36, -0.1],
    z: [-1.1, 1.1],
    tones: black,
  });
  for (const z of [1.7, -1.7]) {
    // The axle, and two arms on each side that hold the bare wheel
    mesh.block({
      x: [-1.05, 1.05],
      y: [-0.62, -0.46],
      z: [z - 0.1, z + 0.1],
      tones: iron,
    });
    const inner = Math.sign(z);
    mesh.mirroredTube(
      [0.42, -0.22, z - inner * 0.75],
      [0.98, -0.5, z],
      0.1,
      black
    );
    mesh.mirroredTube([0.42, 0.12, z], [0.98, -0.32, z], 0.1, black);
  }
  // Two coil springs in front of the nose sides
  mesh.mirroredTube([0.5, 0.42, 1.55], [0.86, -0.4, 1.62], 0.12, iron);
};

/** The tall grille: a bronze frame, closed like a helmet, with a dark opening in the form of a T. */
const addGrille = (mesh: MeshBuilder, colors: Colors, ramps: Ramps): void => {
  const { black, bronze, iron, plate } = colors;
  const { bone } = ramps;
  mesh.block({
    x: [-0.4, 0.4],
    y: [-0.3, 0.84],
    z: [2.28, 2.36],
    tones: black,
  });
  // The frame: two posts, an arch in three parts and a pointed chin
  mesh.mirrored({
    x: [0.34, 0.54],
    y: [-0.24, 0.7],
    z: [2.26, 2.52],
    topX: [0.32, 0.52],
    topZ: [2.26, 2.48],
    tones: bronze,
  });
  mesh.mirrored({
    x: [0.1, 0.54],
    y: [0.66, 0.9],
    z: [2.24, 2.5],
    topX: [0.06, 0.34],
    topZ: [2.26, 2.42],
    tones: bronze,
  });
  mesh.block({
    x: [-0.14, 0.14],
    y: [0.66, 1.02],
    z: [2.2, 2.56],
    topX: [-0.1, 0.1],
    topZ: [2.1, 2.44],
    tones: bronze,
  });
  mesh.block({
    x: [-0.26, 0.26],
    y: [-0.44, -0.18],
    z: [2.3, 2.5],
    topX: [-0.5, 0.5],
    tones: bronze,
  });
  // The cheeks leave the T open.
  mesh.mirrored({
    x: [0.1, 0.36],
    y: [-0.2, 0.34],
    z: [2.3, 2.46],
    topX: [0.09, 0.36],
    topZ: [2.3, 2.5],
    tones: plate,
  });
  mesh.mirrored({
    x: [0.2, 0.35],
    y: [-0.08, 0.08],
    z: [2.44, 2.54],
    tones: iron,
  });
  // The eyes
  mesh.mirrored({
    x: [0.14, 0.33],
    y: [0.42, 0.57],
    z: [2.36, 2.41],
    tones: flat(bone[0]),
  });
};

/** The long open engine between the grille and the cabin. It is not higher than the lower edge of the window. */
const addEngine = (mesh: MeshBuilder, colors: Colors, ramps: Ramps): void => {
  const { black, iron, plate, rust } = colors;
  const { chrome, ink } = ramps;
  const steel: Tones = [ink[0], dim(chrome[0], 0.6), dim(chrome[0], 0.85)];
  mesh.block({
    x: [-0.34, 0.34],
    y: [-0.2, 0.5],
    z: [0.24, 2.06],
    tones: black,
  });
  // Two rows of cylinders in a V, with ribs on the covers
  mesh.mirrored({
    x: [0.16, 0.5],
    y: [0.3, 0.62],
    z: [0.36, 1.94],
    topX: [0.12, 0.38],
    tones: plate,
  });
  for (const z of [0.54, 0.86, 1.18, 1.5, 1.82]) {
    mesh.mirrored({
      x: [0.16, 0.54],
      y: [0.36, 0.67],
      z: [z - 0.08, z + 0.08],
      topX: [0.12, 0.4],
      tones: steel,
    });
  }
  // Three low intakes that open to the front
  for (const z of [0.62, 1.12, 1.62]) {
    mesh.block({
      x: [-0.13, 0.13],
      y: [0.48, 0.76],
      z: [z - 0.1, z + 0.1],
      tones: iron,
    });
    mesh.block({
      x: [-0.21, 0.21],
      y: [0.74, 0.95],
      z: [z - 0.24, z + 0.2],
      topX: [-0.16, 0.16],
      topZ: [z - 0.14, z + 0.2],
      tones: steel,
    });
    mesh.block({
      x: [-0.14, 0.14],
      y: [0.78, 0.91],
      z: [z + 0.16, z + 0.22],
      tones: black,
    });
  }
  // Three thick pipes on each side go down to the rear, above the front tire. The ends are open.
  for (const [z, x, y] of [
    [0.98, 0.98, 0.06],
    [1.42, 0.98, 0.18],
    [1.86, 0.9, 0.36],
  ]) {
    mesh.mirroredTube([0.44, 0.44, z], [x, y, z - 0.74], 0.11, rust);
    mesh.mirroredTube(
      [x - 0.01, y + 0.01, z - 0.72],
      [x + 0.01, y - 0.01, z - 0.77],
      0.075,
      black
    );
  }
  mesh.mirroredTube([0.5, -0.24, -1.2], [0.5, -0.2, -2.6], 0.1, rust);
};

const addCoupe = (mesh: MeshBuilder, colors: Colors): void => {
  const { black, iron, rust, red } = colors;
  mesh.shell({
    sections: COUPE_SECTIONS,
    strips: [rust[0], rust[1], rust[2], rust[1], rust[2]],
    top: rust[2],
  });
  mesh.cap(COUPE_SECTIONS[0], rust[0], 1);
  mesh.cap(COUPE_SECTIONS[COUPE_SECTIONS.length - 1], rust[0], -1);

  // The windshield leans back only a little.
  const lean = new Matrix4().makeRotationX(-0.5);
  turned(mesh, [0, 1.19, -0.18], lean, () => {
    mesh.block({
      x: [-0.48, 0.48],
      y: [-0.17, 0.17],
      z: [-0.1, 0.05],
      topX: [-0.44, 0.44],
      tones: black,
    });
  });
  // One low window on each side, and a small one at the rear
  mesh.mirrored({
    x: [0.5, 0.8],
    y: [0.84, 1.3],
    z: [-1.17, -0.33],
    topX: [0.4, 0.655],
    topZ: [-1.11, -0.41],
    tones: black,
  });
  turned(mesh, [0, 1.2, -1.44], new Matrix4().makeRotationX(0.56), () => {
    mesh.block({
      x: [-0.28, 0.28],
      y: [-0.1, 0.1],
      z: [-0.05, 0.1],
      tones: black,
    });
  });
  // The gaps around the door, the hinges and a dark red area of old paint
  for (const z of [-0.16, -1.02]) {
    mesh.mirrored({
      x: [0.7, 0.862],
      y: [-0.14, 0.78],
      z: [z - 0.025, z + 0.025],
      tones: black,
    });
  }
  mesh.mirrored({
    x: [0.7, 0.866],
    y: [-0.12, 0.2],
    z: [-0.98, -0.55],
    tones: red,
  });
  // The frame below the door
  mesh.mirrored({
    x: [0.6, 0.9],
    y: [-0.32, -0.16],
    z: [-0.95, 0.75],
    tones: iron,
  });
};

/** The round rear fender: its position along the truck and its height. */
const FENDER = [
  [-0.98, 0.06],
  [-1.1, 0.4],
  [-1.38, 0.62],
  [-1.72, 0.68],
  [-2.06, 0.46],
  [-2.26, 0.12],
  [-2.36, -0.12],
] as const;

/** The curved bar over the tail, from the roof to the bumper: x, y and z. */
const TAIL_BAR = [
  [0.42, 1.2, -1.36],
  [0.46, 1.22, -1.75],
  [0.54, 1.02, -2.12],
  [0.66, 0.62, -2.42],
  [0.7, -0.1, -2.56],
] as const;

const addTail = (mesh: MeshBuilder, colors: Colors): void => {
  const { iron, rust, plate, black } = colors;
  // One curved surface goes through the body and stands out on both sides.
  mesh.shell({
    sections: FENDER.map(([z, y]) => ({
      z,
      outline: [
        [1.04, y - 0.2],
        [1.04, y - 0.04],
        [0.92, y + 0.06],
        [0.5, y + 0.08],
      ],
    })),
    strips: [rust[0], rust[1], rust[2]],
    top: rust[1],
  });
  for (let i = 0; i < TAIL_BAR.length - 1; i++) {
    mesh.mirroredTube(TAIL_BAR[i], TAIL_BAR[i + 1], 0.065, iron);
  }
  mesh.block({
    x: [-0.54, 0.54],
    y: [0.98, 1.1],
    z: [-2.18, -2.06],
    tones: iron,
  });
  // The bumper, with a dark plate that holds the lamps
  mesh.block({
    x: [-0.62, 0.62],
    y: [-0.02, 0.32],
    z: [-2.42, -2.2],
    tones: black,
  });
  mesh.block({
    x: [-0.8, 0.8],
    y: [-0.22, -0.06],
    z: [-2.6, -2.44],
    tones: plate,
  });
};

/** The grille and the wedge stand near the front axle, behind the front of the tires. */
const FRONT_SHIFT = -0.22;

/** A low wedge below the grille: an iron V with a thin rusty edge. Only visual. */
const addWedge = (mesh: MeshBuilder, colors: Colors): void => {
  const { black, iron, plate, rust } = colors;
  const [tip, rear, half] = [2.84, 2.46, 0.78];
  mesh.shell({
    sections: [
      {
        z: tip,
        outline: [
          [0.02, -0.7],
          [0.02, -0.42],
          [0.01, -0.4],
        ],
      },
      {
        z: rear,
        outline: [
          [half, -0.66],
          [half, -0.4],
          [0.3, -0.22],
        ],
      },
    ],
    strips: [iron[1], plate[2]],
    top: plate[2],
  });
  mesh.mirroredTube([0, -0.41, tip], [half, -0.39, rear], 0.05, rust);
  mesh.mirroredTube([0.38, -0.3, 2.2], [0.5, -0.52, rear], 0.1, black);
};

/** The two hooks on each side that hold the blade at rest. */
const addHooks = (mesh: MeshBuilder, { black }: Colors): void => {
  for (const z of HINGES) {
    mesh.mirrored({
      x: [0.7, 1.12],
      y: [0.4, 0.55],
      z: [z - 0.09, z + 0.09],
      tones: black,
    });
  }
};

/** The open engine and the bare wheels need an own body, so Gladiator does not use the usual parts. */
export const addGladiatorBody = (mesh: MeshBuilder, ramps: Ramps): void => {
  const colors = gladiatorColors(ramps);
  addChassis(mesh, colors);
  turned(mesh, [0, 0, FRONT_SHIFT], new Matrix4(), () => {
    addGrille(mesh, colors, ramps);
    addWedge(mesh, colors);
  });
  addEngine(mesh, colors, ramps);
  addCoupe(mesh, colors);
  addTail(mesh, colors);
  addHooks(mesh, colors);
};

/** Two narrow slots. */
export const addGladiatorTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  mesh.mirrored({ x: [0.22, 0.56], y: [0.08, 0.25], z, tones });
};

/** The places of the hooks and of the bars along the truck. */
export const HINGES = [0.55, -0.55] as const;
const BLADE_POINTS = 9;
/**
 * The curve of a blade, from the front to the point: the position along the length (0 front, 1 rear), and the inner and
 * the outer edge as shares of the reach. The point is behind the rear end, so the blade looks longer than its hit box.
 */
const BLADE_CURVE = Array.from({ length: BLADE_POINTS }, (_, i) => {
  const share = i / (BLADE_POINTS - 1);
  // Both edges bow out, so the blade is an arc. It is widest in the middle, and both ends are narrow.
  const outer = 0.12 + 0.88 * (1 - (1 - share) ** 2);
  const width = 0.12 - 0.1 * share + 0.8 * share * (1 - share);
  return [share * 1.25, Math.max(0, outer - width), outer] as const;
});
/** The width of the bright ground edge, as a share of the width of the blade. */
const GROUND_SHARE = 0.36;

/** Writes the point of the outer edge at `share` of the curve (0 front, 1 point) to `out`: X is out, Z is forward. In m. */
export const edgeAt = (
  share: number,
  length: number,
  reach: number,
  out: Vector3
): Vector3 => {
  const last = BLADE_CURVE.length - 1;
  const at = Math.min(share * last, last - 0.001);
  const i = Math.floor(at);
  const [z0, , x0] = BLADE_CURVE[i];
  const [z1, , x1] = BLADE_CURVE[i + 1];
  const t = at - i;
  return out.set(
    (x0 + (x1 - x0) * t) * reach,
    0,
    (0.5 - z0 - (z1 - z0) * t) * length
  );
};

/** One narrow curved blade in the XZ plane that ends in a long point. It goes from 0 to `reach` on X. */
export const createBladeGeometry = (
  ramps: Ramps,
  atlas: PaintAtlas,
  length: number,
  reach: number
): BufferGeometry => {
  const { ink, chrome } = ramps;
  const { plate } = gladiatorColors(ramps);
  const steel = dim(chrome[0], 0.34);
  const mesh = new MeshBuilder(atlas);
  // The parts grow on Y. Turned, that is the way out of the truck, and X is the thickness of the blade.
  mesh.transform.makeBasis(
    new Vector3(0, -1, 0),
    new Vector3(1, 0, 0),
    new Vector3(0, 0, 1)
  );
  const sections = BLADE_CURVE.map(([along, inner, outer]): Section => ({
    z: (0.5 - along) * length,
    outline: [
      [0.01, inner * reach],
      [0.06, inner * reach],
      [0.05, (outer - (outer - inner) * GROUND_SHARE) * reach],
      [0.01, outer * reach],
    ],
  }));
  mesh.shell({
    sections,
    strips: [ink[0], steel, chrome[1]],
    top: chrome[1],
  });
  mesh.cap(sections[0], steel, 1);
  // The spine that the bars hold
  mesh.block({
    x: [-0.09, 0.09],
    y: [0, reach * 0.13],
    z: [HINGES[1] - 0.16, HINGES[0] + 0.16],
    tones: plate,
  });
  // The blade curves away from the spine, so a short arm holds its rear part.
  mesh.block({
    x: [-0.07, 0.07],
    y: [0, reach * 0.72],
    z: [HINGES[1] - 0.1, HINGES[1] + 0.1],
    tones: plate,
  });
  return mesh.build();
};

/** A bar on X from 0 to 1. The rig stretches it from the body to the blade. */
export const createBladeBarGeometry = (
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = new MeshBuilder(atlas);
  const { plate, bronze } = gladiatorColors(ramps);
  for (const z of HINGES) {
    mesh.block({
      x: [0, 1],
      y: [-0.09, 0.09],
      z: [z - 0.1, z + 0.1],
      tones: plate,
    });
    mesh.block({
      x: [0.86, 1.02],
      y: [-0.12, 0.13],
      z: [z - 0.13, z + 0.13],
      tones: bronze,
    });
  }
  return mesh.build();
};
