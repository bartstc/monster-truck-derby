import { type MeshBuilder } from "./mesh-builder";
import { type TruckTones } from "./truck-tones";

/** Cyberpunk: a big, angular front splitter with fins, and a thin light line across the nose. */
export const addCyberFront = (mesh: MeshBuilder, tones: TruckTones): void => {
  // The splitter: a wide, flat blade that goes forward and down
  mesh.block({
    x: [-1.12, 1.12],
    y: [-0.26, -0.16],
    z: [2.2, 2.9],
    topX: [-1.02, 1.02],
    topZ: [2.2, 2.74],
    tones: tones.frame,
  });
  // A slanted face from the nose down to the blade
  mesh.block({
    x: [-0.92, 0.92],
    y: [-0.16, 0.16],
    z: [2.3, 2.66],
    topX: [-0.8, 0.8],
    topZ: [2.3, 2.42],
    tones: tones.body,
  });
  // Side canards, with a slant like a wedge
  mesh.mirrored({
    x: [0.98, 1.14],
    y: [-0.26, 0.3],
    z: [2.24, 2.92],
    topZ: [2.24, 2.4],
    tones: tones.body,
  });
  // Air fins in the blade
  for (const x of [0.22, 0.5]) {
    mesh.mirrored({
      x: [x, x + 0.05],
      y: [-0.16, 0.06],
      z: [2.44, 2.82],
      topZ: [2.44, 2.6],
      tones: tones.frame,
    });
  }
  // The neon edge of the blade and the light line across the nose
  mesh.block({
    x: [-1.12, 1.12],
    y: [-0.26, -0.22],
    z: [2.9, 2.93],
    tones: tones.neon,
  });
  mesh.block({
    x: [-0.8, 0.8],
    y: [0.5, 0.55],
    z: [2.36, 2.4],
    tones: tones.neon,
  });
  mesh.mirrored({
    x: [0.8, 0.98],
    y: [0.48, 0.53],
    z: [2.24, 2.36],
    topZ: [2.2, 2.3],
    tones: tones.neon,
  });
};
