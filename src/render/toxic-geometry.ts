import { type BufferGeometry, Matrix4 } from "three";

import {
  type BodySize,
  MeshBuilder,
  MODEL_HALF_SIZE,
  type Tones,
} from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";
import { type TruckTones } from "./truck-tones";

// AIDEV-NOTE: Toxic is an original hazmat tanker. The trefoil is a simple three-lobe sign, not the real biohazard sign.

/** Two chemical tanks lie across the bed, before and behind the barrel. Their centers, in z. */
const TANK_Z = [-0.95, -2.18] as const;
/** The big hazard barrel stands in the middle of the bed. */
const BARREL: readonly [number, number] = [0.85, -1.55];
const BARREL_HALF_HEIGHT = 0.45;
const BARREL_RADIUS = 0.3;
const TANK_Y = 0.68;
const TANK_RADIUS = 0.24;
const TANK_HALF_LENGTH = 0.56;
/** The beacon on the roof, relative to the chassis. The view turns it. In meters, before the scale. */
export const BEACON_POSITION = [0, 1.48, 0.1] as const;

const scaled = (mesh: MeshBuilder, size: BodySize): void => {
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    size.halfLength / MODEL_HALF_SIZE.z
  );
};

/** A faceted armor plow that follows the body, a gas-mask grille with two filter canisters, and a visor slit. */
const addFront = (mesh: MeshBuilder, tones: TruckTones): void => {
  // The face of the plow: a teal plate that slants back like the hood, with a steel blade below
  mesh.block({
    x: [-1.04, 1.04],
    y: [-0.22, 0.3],
    z: [2.3, 2.86],
    topX: [-0.92, 0.92],
    topZ: [2.3, 2.56],
    tones: tones.body,
  });
  mesh.block({
    x: [-1.14, 1.14],
    y: [-0.34, -0.22],
    z: [2.3, 3.0],
    topX: [-1.08, 1.08],
    topZ: [2.3, 2.92],
    tones: tones.chrome,
  });
  // Chamfered wings at the corners. They go back to the fenders, so the plow looks part of the body.
  mesh.mirrored({
    x: [0.9, 1.16],
    y: [-0.3, 0.42],
    z: [2.1, 2.8],
    topX: [0.88, 1.04],
    topZ: [2.1, 2.42],
    tones: tones.body,
  });
  // A thick middle rib with a green light line, as on the hood seam
  mesh.block({
    x: [-0.14, 0.14],
    y: [-0.22, 0.36],
    z: [2.3, 2.92],
    topX: [-0.1, 0.1],
    topZ: [2.3, 2.6],
    tones: tones.frame,
  });
  mesh.block({
    x: [-0.03, 0.03],
    y: [-0.12, 0.24],
    z: [2.9, 2.94],
    topZ: [2.6, 2.64],
    tones: tones.neon,
  });
  // Short orange hazard stripes only on the lower edge of the face
  for (const x of [0.24, 0.48, 0.72]) {
    mesh.mirrored({
      x: [x, x + 0.1],
      y: [-0.22, -0.1],
      z: [2.84, 2.88],
      topX: [x + 0.08, x + 0.18],
      tones: tones.lamp,
    });
  }
  // Rivets along the upper edge, and acid-green lamps on the wings
  for (const x of [0.3, 0.55, 0.8]) {
    mesh.mirrored({
      x: [x - 0.03, x + 0.03],
      y: [0.24, 0.3],
      z: [2.56, 2.62],
      tones: tones.chrome,
    });
  }
  mesh.mirrored({
    x: [0.94, 1.08],
    y: [0.2, 0.28],
    z: [2.6, 2.66],
    topZ: [2.5, 2.56],
    tones: tones.neon,
  });
  // The grille of the mask: a dark plate with a central slit
  mesh.block({
    x: [-0.86, 0.86],
    y: [0.3, 0.72],
    z: [2.28, 2.44],
    topZ: [2.28, 2.38],
    tones: tones.frame,
  });
  mesh.block({
    x: [-0.06, 0.06],
    y: [0.36, 0.64],
    z: [2.44, 2.46],
    tones: tones.glow,
  });
  // Two round filter canisters on the sides of the slit
  for (const x of [-0.44, 0.44]) {
    const outer = mesh.transform.clone();
    mesh.transform
      .multiply(new Matrix4().makeTranslation(x, 0.5, 2.54))
      .multiply(new Matrix4().makeRotationY(Math.PI / 2));
    mesh.lathe([
      [-0.14, 0, tones.chrome[1]],
      [-0.14, 0.18, tones.chrome[0]],
      [0.1, 0.18, tones.body[2]],
      [0.1, 0.12, tones.frame[0]],
      [0.14, 0.12, tones.frame[0]],
      [0.14, 0, tones.frame[0]],
    ]);
    mesh.transform.copy(outer);
  }
  // Armor plates over the windshield. The dark slit between them is the visor.
  mesh.block({
    x: [-0.86, 0.86],
    y: [0.8, 1.06],
    z: [1.1, 1.17],
    topX: [-0.82, 0.82],
    topZ: [0.78, 0.85],
    tones: tones.body,
  });
  mesh.block({
    x: [-0.8, 0.8],
    y: [1.18, 1.36],
    z: [0.66, 0.73],
    topX: [-0.76, 0.76],
    topZ: [0.44, 0.51],
    tones: tones.body,
  });
};

/** Two glass tanks of glowing liquid and a big orange hazard barrel on the bed, with pipes and valves. */
const addTanks = (mesh: MeshBuilder, tones: TruckTones): void => {
  for (const z of TANK_Z) {
    const outer = mesh.transform.clone();
    mesh.transform.multiply(new Matrix4().makeTranslation(0, TANK_Y, z));
    mesh.lathe([
      [-TANK_HALF_LENGTH - 0.06, 0, tones.chrome[1]],
      [-TANK_HALF_LENGTH - 0.06, TANK_RADIUS, tones.chrome[0]],
      [-TANK_HALF_LENGTH, TANK_RADIUS + 0.02, tones.glow[1]],
      [TANK_HALF_LENGTH, TANK_RADIUS + 0.02, tones.chrome[0]],
      [TANK_HALF_LENGTH + 0.06, TANK_RADIUS, tones.chrome[1]],
      [TANK_HALF_LENGTH + 0.06, 0, tones.chrome[1]],
    ]);
    mesh.transform.copy(outer);
    // Two steel bands around each tank
    mesh.mirrored({
      x: [0.24, 0.3],
      y: [TANK_Y - 0.28, TANK_Y + 0.28],
      z: [z - 0.28, z + 0.28],
      tones: tones.frame,
    });
    // An orange valve on the top of the tank, and a pipe to the barrel
    mesh.block({
      x: [0.3, 0.44],
      y: [TANK_Y + 0.22, TANK_Y + 0.36],
      z: [z - 0.07, z + 0.07],
      tones: tones.lamp,
    });
    mesh.tube(
      [0.37, TANK_Y + 0.3, z],
      [0.2, TANK_Y + 0.3, BARREL[1]],
      0.04,
      tones.chrome
    );
  }
  // The barrel stands upright: a dark foot, an orange drum with two dark ribs, and a glowing green lid
  const [y, z] = BARREL;
  const h = BARREL_HALF_HEIGHT;
  const r = BARREL_RADIUS;
  const outer = mesh.transform.clone();
  mesh.transform
    .multiply(new Matrix4().makeTranslation(0, y, z))
    .multiply(new Matrix4().makeRotationZ(Math.PI / 2));
  mesh.lathe([
    [-h, 0, tones.frame[0]],
    [-h, r - 0.02, tones.frame[0]],
    [-h + 0.06, r, tones.lamp[1]],
    [-0.16, r, tones.frame[0]],
    [-0.12, r + 0.02, tones.lamp[1]],
    [0.12, r + 0.02, tones.frame[0]],
    [0.16, r, tones.lamp[1]],
    [h - 0.06, r, tones.chrome[0]],
    [h, r - 0.02, tones.glow[1]],
    [h, 0, tones.glow[1]],
  ]);
  mesh.transform.copy(outer);
  // A trefoil sign on the front and on the rear of the barrel
  for (const face of [
    [z + r - 0.01, z + r + 0.02],
    [z - r - 0.02, z - r + 0.01],
  ] as const) {
    for (const [dx, dy] of [
      [0, 0.06],
      [-0.06, -0.04],
      [0.06, -0.04],
    ] as const) {
      mesh.block({
        x: [dx - 0.04, dx + 0.04],
        y: [y + dy - 0.04, y + dy + 0.04],
        z: face,
        tones: tones.frame,
      });
    }
  }
};

/** Vent stacks behind the cabin, riveted plates, hazard skirts, door signs and a drum rack at the rear. */
const addHazmat = (mesh: MeshBuilder, tones: TruckTones): void => {
  // AIDEV-NOTE: The stacks and the beacon are higher than the roof, so the collision `shell` does not include them.
  // Two vent stacks with a slanted hood each
  mesh.mirroredTube(
    [0.78, 0.8, -0.62],
    [0.78, 1.66, -0.66],
    0.09,
    tones.chrome
  );
  mesh.mirrored({
    x: [0.66, 0.9],
    y: [1.66, 1.74],
    z: [-0.8, -0.54],
    topZ: [-0.8, -0.66],
    tones: tones.frame,
  });
  // The base of the beacon on the roof
  mesh.block({
    x: [-0.14, 0.14],
    y: [1.4, 1.5],
    z: [BEACON_POSITION[2] - 0.14, BEACON_POSITION[2] + 0.14],
    tones: tones.frame,
  });
  // Riveted armor plates on the doors
  mesh.mirrored({
    x: [1.0, 1.06],
    y: [0.1, 0.56],
    z: [-0.6, 0.6],
    topX: [0.98, 1.04],
    tones: tones.body,
  });
  for (const y of [0.16, 0.5]) {
    for (const z of [-0.54, -0.18, 0.18, 0.54]) {
      mesh.mirrored({
        x: [1.06, 1.09],
        y: [y - 0.025, y + 0.025],
        z: [z - 0.025, z + 0.025],
        tones: tones.chrome,
      });
    }
  }
  // The trefoil on the door: three glowing lobes around a dark center
  for (const [y, z] of [
    [0.42, 0],
    [0.24, -0.13],
    [0.24, 0.13],
  ] as const) {
    mesh.mirrored({
      x: [1.09, 1.11],
      y: [y - 0.07, y + 0.07],
      z: [z - 0.07, z + 0.07],
      tones: tones.neon,
    });
  }
  // A warning triangle in front of the trefoil
  mesh.mirrored({
    x: [1.09, 1.11],
    y: [0.22, 0.44],
    z: [0.3, 0.5],
    topZ: [0.395, 0.405],
    tones: tones.lamp,
  });
  // Hazard stripes on the side skirts
  for (const z of [-0.5, -0.2, 0.1, 0.4]) {
    mesh.mirrored({
      x: [1.04, 1.16],
      y: [-0.34, -0.12],
      z: [z, z + 0.12],
      topZ: [z + 0.1, z + 0.22],
      tones: tones.lamp,
    });
  }
  // A small rack of two chemical drums on the rear bumper, between the tail lights
  for (const x of [-0.15, 0.15]) {
    const outer = mesh.transform.clone();
    mesh.transform
      .multiply(new Matrix4().makeTranslation(x, 0.28, -2.58))
      .multiply(new Matrix4().makeRotationZ(Math.PI / 2));
    mesh.lathe([
      [-0.14, 0, tones.frame[0]],
      [-0.14, 0.11, tones.lamp[0]],
      [0.14, 0.11, tones.frame[0]],
      [0.14, 0, tones.frame[0]],
    ]);
    mesh.transform.copy(outer);
  }
};

export const addToxicBody = (mesh: MeshBuilder, tones: TruckTones): void => {
  addFront(mesh, tones);
  addTanks(mesh, tones);
  addHazmat(mesh, tones);
};

/** Toxic tail lights: two orange hazard chevrons on each side, and a green drip under the exhaust. */
export const addToxicTail = (
  mesh: MeshBuilder,
  tones: Tones,
  z: readonly [number, number]
): void => {
  for (const x of [0.36, 0.6]) {
    mesh.mirrored({
      x: [x, x + 0.08],
      y: [0.3, 0.46],
      z,
      topX: [x + 0.14, x + 0.22],
      tones,
    });
    mesh.mirrored({
      x: [x + 0.14, x + 0.22],
      y: [0.46, 0.62],
      z,
      topX: [x, x + 0.08],
      tones,
    });
  }
};

/** Everything that bubbles and leaks on Toxic: bubbles in the tanks, the mist over the vents and the drips. */
export const createToxicGlowGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { toxic } = ramps;
  const mesh = new MeshBuilder(atlas);
  scaled(mesh, size);
  const lime: Tones = [toxic[2], toxic[2], toxic[2]];
  const mist: Tones = [toxic[0], toxic[1], toxic[1]];
  // Green liquid that runs over the edge of the barrel lid, and bubbles on the lid
  const [barrelY, barrelZ] = BARREL;
  const lid = barrelY + BARREL_HALF_HEIGHT;
  for (const [x, low] of [
    [0.2, 0.22],
    [-0.12, 0.12],
  ] as const) {
    mesh.block({
      x: [x - 0.03, x + 0.03],
      y: [lid - low, lid],
      z: [barrelZ + BARREL_RADIUS, barrelZ + BARREL_RADIUS + 0.03],
      tones: lime,
    });
  }
  mesh.block({
    x: [-0.06, 0.02],
    y: [lid, lid + 0.04],
    z: [barrelZ - 0.08, barrelZ],
    tones: lime,
  });
  mesh.block({
    x: [0.1, 0.16],
    y: [lid, lid + 0.04],
    z: [barrelZ + 0.06, barrelZ + 0.12],
    tones: lime,
  });
  // Bubbles on the top of each tank
  for (const z of TANK_Z) {
    for (const [x, dz] of [
      [-0.36, 0.06],
      [-0.06, -0.1],
      [0.3, 0.02],
    ] as const) {
      mesh.block({
        x: [x - 0.04, x + 0.04],
        y: [TANK_Y + TANK_RADIUS + 0.02, TANK_Y + TANK_RADIUS + 0.06],
        z: [z + dz - 0.04, z + dz + 0.04],
        tones: lime,
      });
    }
  }
  // Thin mist that leaks from the vents, in stepped puffs
  for (const [y, half, dz] of [
    [1.78, 0.08, 0],
    [1.92, 0.12, -0.08],
    [2.1, 0.08, -0.18],
  ] as const) {
    mesh.mirrored({
      x: [0.78 - half, 0.78 + half],
      y: [y, y + half],
      z: [-0.66 + dz - half, -0.66 + dz + half],
      tones: mist,
    });
  }
  // A drip under the exhaust
  mesh.mirrored({
    x: [0.48, 0.52],
    y: [-0.36, -0.26],
    z: [-2.6, -2.56],
    tones: lime,
  });
  return mesh.build();
};

/** The hazard beacon: a lens with one bright side. Its center is the origin, so the view can turn it. */
export const createToxicBeaconGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { toxic } = ramps;
  const mesh = new MeshBuilder(atlas);
  scaled(mesh, size);
  mesh.block({
    x: [-0.1, 0.1],
    y: [0, 0.16],
    z: [-0.1, 0.1],
    tones: [toxic[0], toxic[1], toxic[1]],
  });
  mesh.block({
    x: [-0.06, 0.06],
    y: [0.02, 0.14],
    z: [0.1, 0.13],
    tones: [toxic[2], toxic[2], toxic[2]],
  });
  return mesh.build();
};
