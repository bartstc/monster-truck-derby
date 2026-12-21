import { type MeshBuilder, type Tones } from "./mesh-builder";
import { type TruckTones } from "./truck-tones";

// AIDEV-NOTE: Mammoth is an original design: a heavy, furry truck with two curved tusks. It shares the closed box
// of Frost, without the fin.

/** The tusk, from the root at the bumper to the tip. Each row: z, y, half thickness. */
const TUSK = [
  [2.3, 0.05, 0.13],
  [2.75, -0.05, 0.12],
  [3.15, 0.02, 0.1],
  [3.45, 0.25, 0.08],
  [3.6, 0.55, 0.06],
  [3.62, 0.8, 0.035],
] as const;
/** The tusks bend in toward the center at the tip. */
const TUSK_X = [0.62, 0.64, 0.6, 0.54, 0.47, 0.42] as const;

/** Mammoth: a round brow over the grille, two bone tusks, small eyes, a ridge of fur on the roof and the box, and
 * side pipes. */
export const addMammothBody = (mesh: MeshBuilder, tones: TruckTones): void => {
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
  // The trunk: a short dark block in the middle, down over the bumper
  mesh.block({
    x: [-0.16, 0.16],
    y: [-0.1, 0.45],
    z: [2.55, 2.75],
    topX: [-0.2, 0.2],
    tones: [tones.body[0], tones.body[0], tones.body[1]],
  });
  // Small eyes under the brow
  mesh.mirrored({
    x: [0.42, 0.62],
    y: [0.4, 0.48],
    z: [2.6, 2.64],
    tones: tones.lamp,
  });
  // Two tusks of bone, from tapered blocks between the rows
  for (let i = 0; i < TUSK.length - 1; i++) {
    const [z0, y0, h0] = TUSK[i];
    const [z1, y1, h1] = TUSK[i + 1];
    const x0 = TUSK_X[i];
    const x1 = TUSK_X[i + 1];
    mesh.mirrored({
      x: [x0 - h0, x0 + h0],
      y: [Math.min(y0, y1) - h0, Math.max(y0, y1) + h1],
      z: [z0, z1],
      topX: [x1 - h1, x1 + h1],
      tones: tones.bone,
    });
  }
  // A ridge of fur: rows of small, rough blocks along the roof and the box
  for (let i = 0; i < 9; i++) {
    const z = 0.5 - i * 0.32;
    const high = i % 2 === 0 ? 0.14 : 0.08;
    const y = z > -0.4 ? 1.48 : 1.42 - 0.5 * ((-0.42 - z) / 1.98) ** 2;
    mesh.block({
      x: [-0.2, 0.2],
      y: [y - 0.04, y + high],
      z: [z - 0.14, z + 0.14],
      topX: [-0.08, 0.08],
      tones: [tones.body[0], tones.body[1], tones.body[1]],
    });
  }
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
  // A dark open end at the rear of each pipe
  mesh.mirrored({
    x: [1.18, 1.3],
    y: [-0.31, -0.15],
    z: [-0.74, -0.72],
    tones: tones.frame,
  });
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
