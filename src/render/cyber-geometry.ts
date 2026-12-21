import { type MeshBuilder } from "./mesh-builder";
import { type TruckTones } from "./truck-tones";

/** The height of the top of the nose wedge at `z`. It continues the hood down to a sharp lip. */
const noseY = (z: number): number => 0.66 - ((z - 2.2) / 0.78) * 0.68;

/**
 * Cyberpunk: a low, sharp wedge nose that continues the hood, with Y-shaped light lines, dark side intakes and a thin
 * neon lip. One shape with the body, not a part on the bumper.
 */
export const addCyberFront = (mesh: MeshBuilder, tones: TruckTones): void => {
  // The wedge: the top goes from the hood edge down to the lip, and the sides narrow to the front
  mesh.block({
    x: [-1.02, 1.02],
    y: [-0.28, 0.66],
    z: [2.2, 2.98],
    topX: [-0.86, 0.86],
    topZ: [2.2, 2.98],
    topFrontY: noseY(2.98),
    tones: tones.body,
  });
  // A thin dark splitter under the lip
  mesh.block({
    x: [-0.98, 0.98],
    y: [-0.32, -0.26],
    z: [2.3, 3.04],
    tones: tones.frame,
  });
  // Y-shaped light lines on the slope: a line along the edge, and a short arm in to the middle
  const light = (x: readonly [number, number], z: readonly [number, number]) =>
    mesh.mirrored({
      x,
      y: [noseY(z[1]) - 0.02, noseY(z[0]) + 0.025],
      z,
      topFrontY: noseY(z[1]) + 0.025,
      tones: tones.neon,
    });
  light([0.74, 0.82], [2.32, 2.74]);
  light([0.5, 0.82], [2.56, 2.62]);
  light([0.82, 0.92], [2.7, 2.78]);
  // Dark, slanted air intakes low on each side of the slope, and a dark middle slot
  mesh.mirrored({
    x: [0.3, 0.68],
    y: [noseY(2.94) - 0.02, noseY(2.8) + 0.02],
    z: [2.8, 2.94],
    topX: [0.34, 0.62],
    topFrontY: noseY(2.94) + 0.02,
    tones: tones.frame,
  });
  mesh.block({
    x: [-0.18, 0.18],
    y: [noseY(2.92) - 0.02, noseY(2.84) + 0.02],
    z: [2.84, 2.92],
    topFrontY: noseY(2.92) + 0.02,
    tones: tones.frame,
  });
  // The neon edge of the lip
  mesh.block({
    x: [-0.98, 0.98],
    y: [-0.28, -0.24],
    z: [2.98, 3.01],
    tones: tones.neon,
  });
};

/** Cyberpunk: a data core in the bed with an antenna mast, and circuit traces on the doors. */
export const addCyberRig = (mesh: MeshBuilder, tones: TruckTones): void => {
  // The data core: a dark server rack in the middle of the bed, with a slanted top
  mesh.block({
    x: [-0.62, 0.62],
    y: [0.4, 1.12],
    z: [-1.6, -0.95],
    topX: [-0.56, 0.56],
    topZ: [-1.56, -1.05],
    tones: tones.frame,
  });
  // Neon slats on the rear face and the sides of the rack
  for (const x of [-0.42, -0.21, 0, 0.21, 0.42]) {
    mesh.block({
      x: [x - 0.04, x + 0.04],
      y: [0.52, 1.02],
      z: [-1.63, -1.6],
      tones: tones.neon,
    });
  }
  for (const y of [0.56, 0.74, 0.92]) {
    mesh.mirrored({
      x: [0.62, 0.65],
      y: [y, y + 0.06],
      z: [-1.5, -1.05],
      tones: tones.neon,
    });
  }
  // Acid-green glitch pixels on the top of the rack
  for (const [x, z] of [
    [-0.4, -1.4],
    [-0.1, -1.2],
    [0.28, -1.46],
    [0.4, -1.15],
  ] as const) {
    mesh.block({
      x: [x - 0.05, x + 0.05],
      y: [1.12, 1.15],
      z: [z - 0.05, z + 0.05],
      tones: tones.glow,
    });
  }
  // An antenna mast on the rack, with a small dish and a light at the tip
  mesh.tube([0.42, 1.12, -1.3], [0.42, 1.95, -1.3], 0.03, tones.chrome);
  mesh.block({
    x: [0.3, 0.54],
    y: [1.5, 1.66],
    z: [-1.26, -1.2],
    topX: [0.34, 0.5],
    tones: tones.chrome,
  });
  mesh.block({
    x: [0.39, 0.45],
    y: [1.95, 2.01],
    z: [-1.33, -1.27],
    tones: tones.neon,
  });
  // Circuit traces on each door: a line with a step up, and two square pads
  mesh.mirrored({
    x: [1.0, 1.03],
    y: [0.24, 0.27],
    z: [-0.55, 0.05],
    tones: tones.neon,
  });
  mesh.mirrored({
    x: [1.0, 1.03],
    y: [0.24, 0.46],
    z: [0.05, 0.08],
    tones: tones.neon,
  });
  mesh.mirrored({
    x: [1.0, 1.03],
    y: [0.43, 0.46],
    z: [0.08, 0.4],
    tones: tones.neon,
  });
  for (const [y, z] of [
    [0.22, -0.6],
    [0.41, 0.42],
  ] as const) {
    mesh.mirrored({
      x: [1.0, 1.035],
      y: [y, y + 0.07],
      z: [z - 0.04, z + 0.04],
      tones: tones.glow,
    });
  }
};
