import RAPIER, {
  type Collider,
  type World,
} from "@dimforge/rapier3d-deterministic-compat";

import { halfPipeStrips, pipeBanks } from "@/lib/half-pipe";
import {
  revolveProfile,
  type RoundArena,
  roundArenaProfile,
} from "@/lib/round-arena";

import { ARENA_GROUPS } from "./collision-groups";
import { detCos, detSin } from "./math/det";

const FLOOR_HALF_THICKNESS = 2;
/** The segments of the circle of a round arena. */
const ROUND_STEPS = 64;

export interface SpawnPoint {
  x: number;
  y: number;
  z: number;
  /** 0 looks to +Z. A positive angle turns to +X. */
  yawRad: number;
  rollRad?: number;
}

/** A wedge on the floor. It goes up in the direction of `yawRad`. `x` and `z` are the center of its base. */
export interface RampData {
  x: number;
  z: number;
  yawRad: number;
  width: number;
  length: number;
  height: number;
  /** The name of its art in `src/render/obstacle-geometry.ts`. The sim ignores it. */
  look?: string;
}

export interface BlockData {
  x: number;
  z: number;
  halfWidth: number;
  halfHeight: number;
  halfLength: number;
  /** Refer to `RampData.look`. */
  look?: string;
}

/** A half-pipe that is open at both ends. The trucks drive along its local Z axis. */
export interface PipeData {
  x: number;
  z: number;
  /** A multiple of 90°, because the bots avoid the rectangle around it. */
  yawRad: number;
  width: number;
  height: number;
  length: number;
}

export interface MovableData {
  type: string;
  x: number;
  z: number;
  yawRad: number;
}

/** A plate that goes down on a timer. The posts at its sides are `blocks`. */
export interface CrusherData {
  x: number;
  z: number;
  halfWidth: number;
  halfLength: number;
}

/** Burning ground. It has no collider. */
export interface PitData {
  x: number;
  z: number;
  radius: number;
}

/** Spikes on a part of a wall. `x` and `z` are the center of the part, on the inner face of the wall. */
export interface SpikesData {
  x: number;
  z: number;
  /** The direction from the wall into the arena. Its length is 1. */
  normalX: number;
  normalZ: number;
  width: number;
}

/** An obstacle that pushes trucks away. Refer to `src/sim/obstacles/movers.ts`. */
export interface MoverData {
  /** The name of its values in `obstacles.json` and of its art. */
  look: string;
  x: number;
  z: number;
  yawRad: number;
  /** It goes this far to both sides along `yawRad`, in meters. */
  travel?: number;
  /** The start of its period, 0..1. */
  phase?: number;
}

/** A place with one powerup. It always has the same type. */
export interface PadData {
  /** A `PowerupKind`. It is a text, because the data comes from JSON. */
  kind: string;
  x: number;
  z: number;
  /** The height of a powerup in the air, behind a ramp. Without it, the powerup is on the floor. */
  y?: number;
}

export interface ArenaData {
  gravityScale: number;
  /** Half of the size along X. Without `halfLength`, the arena is a square. */
  halfSize: number;
  /** The collider is higher than the visible wall, so that no jump leaves the arena. */
  wall: { thickness: number; visibleHeight: number; colliderHeight: number };
  ramps: RampData[];
  blocks: BlockData[];
  spawns: SpawnPoint[];
  pads: PadData[];
  /** Half of the size along Z, for a rectangle. */
  halfLength?: number;
  /** A round floor with a valley and a bank. Then `halfSize` is the radius, and the square walls are not made. */
  round?: RoundArena;
  pipes?: PipeData[];
  /** For the limit, refer to docs/game/physics.md. */
  movables?: MovableData[];
  crusher?: CrusherData;
  pits?: PitData[];
  spikes?: SpikesData[];
  movers?: MoverData[];
  /** The explosive barrels. */
  barrels?: { x: number; z: number }[];
}

const addBox = (
  world: World,
  x: number,
  y: number,
  z: number,
  halfX: number,
  halfY: number,
  halfZ: number
): Collider =>
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(halfX, halfY, halfZ)
      .setTranslation(x, y, z)
      .setCollisionGroups(ARENA_GROUPS)
  );

const addHull = (
  world: World,
  points: Float32Array,
  { x, z, yawRad }: { x: number; z: number; yawRad: number }
): Collider => {
  const desc = RAPIER.ColliderDesc.convexHull(points);
  if (!desc) throw new Error("The obstacle has no volume.");

  return world.createCollider(
    desc
      .setTranslation(x, 0, z)
      .setRotation({
        x: 0,
        y: detSin(yawRad / 2),
        z: 0,
        w: detCos(yawRad / 2),
      })
      .setCollisionGroups(ARENA_GROUPS)
  );
};

const addRamp = (world: World, ramp: RampData): Collider => {
  const w = ramp.width / 2;
  const l = ramp.length / 2;
  const h = ramp.height;
  // prettier-ignore
  const points = new Float32Array([
    -w, 0, -l,   w, 0, -l,
    -w, 0, l,    w, 0, l,
    -w, h, l,    w, h, l,
  ]);
  return addHull(world, points, ramp);
};

/** One hull for each strip of the cross-section. */
const addPipe = (world: World, pipe: PipeData): Collider[] => {
  const l = pipe.length / 2;
  const { width, height } = pipe;
  const strips = [
    ...halfPipeStrips(width, height),
    ...pipeBanks(width, height),
  ];
  return strips.map(({ x0, y0, x1, y1 }) => {
    // prettier-ignore
    const points = new Float32Array([
      x0, 0, -l,   x1, 0, -l,   x0, y0, -l,   x1, y1, -l,
      x0, 0, l,    x1, 0, l,    x0, y0, l,    x1, y1, l,
    ]);
    return addHull(world, points, pipe);
  });
};

const addObstacles = (world: World, arena: ArenaData): Collider[] => [
  ...arena.ramps.map((ramp) => addRamp(world, ramp)),
  ...arena.blocks.map((block) =>
    addBox(
      world,
      block.x,
      block.halfHeight,
      block.z,
      block.halfWidth,
      block.halfHeight,
      block.halfLength
    )
  ),
  ...(arena.pipes ?? []).flatMap((pipe) => addPipe(world, pipe)),
];

/** One mesh: the valley, the flat floor, the bank and the wall. A flat box under it catches a truck that sinks. */
const addRoundFloor = (world: World, arena: ArenaData, round: RoundArena) => {
  const circle = Array.from({ length: ROUND_STEPS }, (_, i) => {
    const angle = (i * 2 * Math.PI) / ROUND_STEPS;
    return { cos: detCos(angle), sin: detSin(angle) };
  });
  const { vertices, indices } = revolveProfile(
    roundArenaProfile(round, arena.wall.colliderHeight),
    circle
  );
  const mesh = world.createCollider(
    RAPIER.ColliderDesc.trimesh(vertices, indices).setCollisionGroups(
      ARENA_GROUPS
    )
  );
  const outer = round.radius + arena.wall.thickness;
  addBox(
    world,
    0,
    -round.valleyDepth - 0.3 - FLOOR_HALF_THICKNESS,
    0,
    outer,
    FLOOR_HALF_THICKNESS,
    outer
  );
  return mesh;
};

/** Adds the static colliders. The top of the floor is at y = 0. Returns all colliders without the floor. */
export const createArena = (world: World, arena: ArenaData): Collider[] => {
  if (arena.round) {
    return [
      addRoundFloor(world, arena, arena.round),
      ...addObstacles(world, arena),
    ];
  }
  const half = arena.halfSize;
  const halfZ = arena.halfLength ?? half;
  const wallHalf = arena.wall.thickness / 2;
  const wallY = arena.wall.colliderHeight / 2;
  const outer = half + arena.wall.thickness;
  const outerZ = halfZ + arena.wall.thickness;

  addBox(
    world,
    0,
    -FLOOR_HALF_THICKNESS,
    0,
    outer,
    FLOOR_HALF_THICKNESS,
    outerZ
  );
  return [
    addBox(world, half + wallHalf, wallY, 0, wallHalf, wallY, outerZ),
    addBox(world, -half - wallHalf, wallY, 0, wallHalf, wallY, outerZ),
    addBox(world, 0, wallY, halfZ + wallHalf, outer, wallY, wallHalf),
    addBox(world, 0, wallY, -halfZ - wallHalf, outer, wallY, wallHalf),
    ...addObstacles(world, arena),
  ];
};
