import { type BufferGeometry, Matrix4 } from "three";

import { turned } from "./junkburner-geometry";
import {
  MeshBuilder,
  type Point,
  type Section,
  type Tones,
} from "./mesh-builder";
import { dim, type PaintAtlas, type Ramps } from "./paint-map";
import { YELLOW } from "./truck-tones";

/**
 * The open end of the one flat, wide exhaust pipe in the center. The smoke comes from x and -x. The pipe and the boost
 * flame turn up by the angle.
 */
export const HORNET_EXHAUST: Point = [0.17, 0.3, -2.84];
export const HORNET_FLAME_TURN_RAD = 0.2;
const PIPE_HALF = [0.38, 0.15] as const;
const PIPE_LENGTH = 0.6;
/** The steps of the boost flame, 1 m along -Z. The last one is a separate spark. */
const FLAME = [
  { from: 0, to: 0.22, x: 0.32, y: 0.11 },
  { from: 0.22, to: 0.48, x: 0.42, y: 0.19 },
  { from: 0.48, to: 0.72, x: 0.28, y: 0.13 },
  { from: 0.86, to: 1, x: 0.14, y: 0.08 },
] as const;

/** The engine cover, from the roof to the tail: z, half width and height. */
const COVER = [
  [-0.5, 0.83, 1.3],
  [-0.95, 0.84, 1.22],
  [-1.4, 0.86, 1.1],
  [-1.85, 0.89, 0.97],
  [-2.33, 0.92, 0.86],
] as const;
/** The dark slats on the engine cover: z and height. */
const SLATS = [
  [-1.1, 1.18],
  [-1.42, 1.09],
  [-1.74, 1],
] as const;

/** The static parts: the splitter, the side intakes, the engine cover, the wing, the diffuser and the pipe. */
export const addHornetBody = (mesh: MeshBuilder, ramps: Ramps): void => {
  const { violet, ink, volt, bone } = ramps;
  const dark: Tones = [ink[0], violet[0], violet[1]];
  const black: Tones = [ink[0], ink[0], violet[0]];
  const yellow = dim(volt[0], YELLOW);
  const light = dim(volt[1], YELLOW);
  const paint: Tones = [yellow, yellow, light];
  const pipe: Tones = [violet[1], dim(bone[0], 0.5), dim(bone[0], 0.75)];

  // The wide splitter below the nose, with a thin yellow lip and two end plates
  mesh.block({
    x: [-1.08, 1.08],
    y: [-0.28, -0.16],
    z: [2, 2.86],
    topX: [-1.02, 1.02],
    topZ: [2, 2.74],
    tones: black,
  });
  mesh.block({
    x: [-0.8, 0.8],
    y: [-0.16, 0.1],
    z: [2.1, 2.5],
    topZ: [2.1, 2.36],
    tones: black,
  });
  // Two painted corners leave a dark opening in the center, which becomes wider to the bottom.
  mesh.mirrored({
    x: [0.44, 1.02],
    y: [-0.18, 0.06],
    z: [2.2, 2.7],
    topX: [0.74, 1.02],
    topZ: [2.2, 2.46],
    tones: paint,
  });
  mesh.mirrored({
    x: [1.02, 1.12],
    y: [-0.32, 0.06],
    z: [2.2, 2.84],
    topZ: [2.2, 2.45],
    tones: paint,
  });

  // The engine cover makes one line from the roof to the tail.
  const sections = COVER.map(([z, width, y]): Section => ({
    z,
    outline: [
      [0.95, 0.74],
      [width, y - 0.08],
      [width - 0.14, y],
    ],
  }));
  mesh.shell({
    sections,
    strips: [yellow, light],
    top: {
      map: "roof",
      z: [COVER[0][0], COVER[4][0]],
      across: [0.7, -0.7],
    },
  });
  mesh.cap(sections[0], yellow, 1);
  mesh.cap(sections[4], violet[0], -1);
  for (const [z, y] of SLATS) {
    mesh.block({
      x: [-0.46, 0.46],
      y: [y - 0.1, y + 0.05],
      z: [z - 0.1, z + 0.1],
      topX: [-0.42, 0.42],
      topZ: [z - 0.1, z + 0.02],
      tones: black,
    });
  }

  // The air intakes between the door and the rear wheel
  mesh.mirrored({
    x: [0.8, 0.99],
    y: [0.8, 1.08],
    z: [-1.2, -0.62],
    topX: [0.76, 0.9],
    topZ: [-1.1, -0.72],
    tones: black,
  });

  // The rear wing: a low plank on two struts, between two end plates
  mesh.block({
    x: [-0.94, 0.94],
    y: [1.28, 1.36],
    z: [-2.72, -2.26],
    topFrontY: 1.31,
    tones: paint,
  });
  mesh.mirrored({
    x: [0.42, 0.5],
    y: [0.84, 1.29],
    z: [-2.3, -2.05],
    topZ: [-2.6, -2.36],
    tones: dark,
  });
  mesh.mirrored({
    x: [0.94, 1.03],
    y: [1.02, 1.46],
    z: [-2.66, -2.36],
    topZ: [-2.86, -2.2],
    tones: dark,
  });

  // The tall diffuser with four yellow fins
  mesh.block({
    x: [-0.9, 0.9],
    y: [-0.34, 0.2],
    z: [-2.3, -2],
    topZ: [-2.5, -2],
    tones: black,
  });
  for (const x of [0.2, 0.8]) {
    mesh.mirrored({
      x: [x, x + 0.08],
      y: [-0.42, 0.14],
      z: [-2.56, -2.1],
      topZ: [-2.6, -2.1],
      tones: paint,
    });
  }

  // The exhaust pipe, with a dark opening
  const [halfX, halfY] = PIPE_HALF;
  const [, endY, endZ] = HORNET_EXHAUST;
  turned(
    mesh,
    [0, endY, endZ],
    new Matrix4().makeRotationX(HORNET_FLAME_TURN_RAD),
    () => {
      mesh.block({
        x: [-halfX, halfX],
        y: [-halfY, halfY],
        z: [0, PIPE_LENGTH],
        tones: pipe,
      });
      mesh.block({
        x: [-halfX + 0.07, halfX - 0.07],
        y: [-halfY + 0.06, halfY - 0.06],
        z: [-0.02, 0.1],
        tones: [ink[0], ink[0], ink[0]],
      });
    }
  );
};

/** One wide boost flame. The view moves it to `HORNET_EXHAUST`, turns it up and changes its length. */
export const createHornetFlameGeometry = (
  { volt, hazard }: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = new MeshBuilder(atlas);
  const colors = [volt[1], hazard[1], hazard[0], hazard[0]];
  FLAME.forEach(({ from, to, x, y }, i) => {
    const color = colors[i];
    mesh.block({
      x: [-x, x],
      y: [-y, y],
      z: [-to, -from],
      tones: [color, color, color],
    });
  });
  return mesh.build();
};

/** Two wide lamps that become thin to the center. The paint of the side continues them around the corner. */
export const addHornetTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  mesh.mirrored({
    x: [0.42, 0.93],
    y: [0.5, 0.68],
    z,
    topX: [0.26, 0.9],
    tones,
  });
};
