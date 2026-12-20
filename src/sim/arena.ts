import RAPIER, { type Collider, type World } from "@dimforge/rapier3d-compat";

import { ARENA_GROUPS } from "./collision-groups";
import { detCos, detSin } from "./math/det";

const FLOOR_HALF_THICKNESS = 2;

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
}

export interface BlockData {
  x: number;
  z: number;
  halfWidth: number;
  halfHeight: number;
  halfLength: number;
}

export interface ArenaData {
  gravityScale: number;
  halfSize: number;
  /** The collider is higher than the visible wall, so that no jump leaves the arena. */
  wall: { thickness: number; visibleHeight: number; colliderHeight: number };
  ramps: RampData[];
  blocks: BlockData[];
  spawns: SpawnPoint[];
  /** The powerup pads, on the floor. */
  pads: { x: number; z: number }[];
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
  const desc = RAPIER.ColliderDesc.convexHull(points);
  if (!desc) throw new Error("The ramp has no volume.");

  return world.createCollider(
    desc
      .setTranslation(ramp.x, 0, ramp.z)
      .setRotation({
        x: 0,
        y: detSin(ramp.yawRad / 2),
        z: 0,
        w: detCos(ramp.yawRad / 2),
      })
      .setCollisionGroups(ARENA_GROUPS)
  );
};

/** Adds the static colliders. The top of the floor is at y = 0. Returns all colliders without the floor. */
export const createArena = (world: World, arena: ArenaData): Collider[] => {
  const half = arena.halfSize;
  const wallHalf = arena.wall.thickness / 2;
  const wallY = arena.wall.colliderHeight / 2;
  const outer = half + arena.wall.thickness;

  addBox(
    world,
    0,
    -FLOOR_HALF_THICKNESS,
    0,
    outer,
    FLOOR_HALF_THICKNESS,
    outer
  );
  return [
    addBox(world, half + wallHalf, wallY, 0, wallHalf, wallY, outer),
    addBox(world, -half - wallHalf, wallY, 0, wallHalf, wallY, outer),
    addBox(world, 0, wallY, half + wallHalf, outer, wallY, wallHalf),
    addBox(world, 0, wallY, -half - wallHalf, outer, wallY, wallHalf),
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
  ];
};
