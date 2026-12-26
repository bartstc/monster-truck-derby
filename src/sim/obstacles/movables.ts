import RAPIER, {
  type Collider,
  type RigidBody,
  type World,
} from "@dimforge/rapier3d-deterministic-compat";

import obstacles from "@/data/obstacles.json";
import { roundFloorHeight } from "@/lib/round-arena";

import { type ArenaData, type MovableData } from "../arena";
import { ARENA_GROUPS, LIGHT_GROUPS } from "../collision-groups";
import { type CombatTuning } from "../combat/damage";
import { detCos, detSin } from "../math/det";
import { copyQuat, copyVec, dot, setDifference } from "../math/vec";
import {
  type MovableState,
  type SimEvent,
  type SimState,
  type Vec3,
} from "../types";
import { type Truck, WHEEL_COUNT } from "../vehicle/truck";

type ContactManifold = Parameters<Parameters<World["contactPair"]>[2]>[0];

export interface MovableTuning {
  halfWidth: number;
  halfHeight: number;
  halfLength: number;
  /** A cylinder with the radius `halfWidth`. Otherwise a box. */
  round: boolean;
  /** The wheels do not climb it. The truck only pushes it away. */
  light: boolean;
  crushable: boolean;
  massKg: number;
  friction: number;
  restitution: number;
  linearDamping: number;
  angularDamping: number;
}

/** A movable obstacle: its body, and its state in `SimState.curr`. */
export interface Movable {
  tuning: MovableTuning;
  body: RigidBody;
  state: MovableState;
}

const TUNINGS: Record<string, MovableTuning> = obstacles.movables;
/** A truck and a movable with a larger distance cannot touch. In meters. */
const REACH = 6;

const relative: Vec3 = { x: 0, y: 0, z: 0 };
const normal: Vec3 = { x: 0, y: 0, z: 0 };
const contact = { closing: 0, impulse: 0, upright: 0, pos: { ...normal } };

const tuningOf = (type: string): MovableTuning => {
  const tuning = TUNINGS[type];
  if (!tuning) throw new Error(`Unknown movable obstacle: ${type}`);
  return tuning;
};

const createState = (
  { type, x, z, yawRad }: MovableData,
  { round }: ArenaData
): MovableState => {
  const floor = round ? roundFloorHeight(round, Math.sqrt(x * x + z * z)) : 0;
  return {
    type,
    pos: { x, y: floor + tuningOf(type).halfHeight, z },
    rot: { x: 0, y: detSin(yawRad / 2), z: 0, w: detCos(yawRad / 2) },
    vel: { x: 0, y: 0, z: 0 },
    crushed: false,
  };
};

export const createMovableStates = (arena: ArenaData): MovableState[] =>
  (arena.movables ?? []).map((data) => createState(data, arena));

export const createMovable = (world: World, state: MovableState): Movable => {
  const tuning = tuningOf(state.type);
  const { halfWidth, halfHeight, halfLength } = tuning;
  const { x, y, z } = state.pos;
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setRotation(state.rot)
      .setLinearDamping(tuning.linearDamping)
      .setAngularDamping(tuning.angularDamping)
  );
  const shape = tuning.round
    ? RAPIER.ColliderDesc.cylinder(halfHeight, halfWidth)
    : RAPIER.ColliderDesc.cuboid(halfWidth, halfHeight, halfLength);
  world.createCollider(
    shape
      .setMass(tuning.massKg)
      .setFriction(tuning.friction)
      .setRestitution(tuning.restitution)
      .setCollisionGroups(tuning.light ? LIGHT_GROUPS : ARENA_GROUPS),
    body
  );
  return { tuning, body, state };
};

export const copyMovables = (
  from: readonly MovableState[],
  out: readonly MovableState[]
): void => {
  for (let i = 0; i < from.length; i++) {
    copyVec(from[i].pos, out[i].pos);
    copyQuat(from[i].rot, out[i].rot);
    copyVec(from[i].vel, out[i].vel);
    out[i].crushed = from[i].crushed;
  }
};

/** Makes the car flat for the rest of the match. */
export const crushMovable = ({ tuning, body, state }: Movable): void => {
  if (!tuning.crushable || state.crushed) return;
  state.crushed = true;
  body.collider(0).setHalfExtents({
    x: tuning.halfWidth,
    y: tuning.halfHeight * obstacles.crush.heightShare,
    z: tuning.halfLength,
  });
  body.wakeUp();
};

const addManifold = (manifold: ContactManifold, flipped: boolean): void => {
  let impulse = 0;
  for (let i = 0; i < manifold.numContacts(); i++) {
    impulse += manifold.contactImpulse(i);
  }
  if (impulse <= 0) return;
  manifold.normal(normal);
  // From the truck to the movable. A truck on top of a car has a normal that points down.
  const sign = flipped ? -1 : 1;
  contact.impulse += impulse;
  contact.upright = Math.max(contact.upright, -sign * normal.y);
  const closing = sign * dot(relative, normal);
  if (closing <= contact.closing) return;
  contact.closing = closing;
  if (manifold.numSolverContacts() > 0) {
    manifold.solverContactPoint(0, contact.pos);
  }
};

const standsOn = ({ vehicle }: Truck, collider: Collider): boolean => {
  for (let i = 0; i < WHEEL_COUNT; i++) {
    if (vehicle.wheelGroundObject(i)?.handle === collider.handle) return true;
  }
  return false;
};

/**
 * Reads the bodies after the physics step, crushes the cars below the trucks and sends the hits for the sound.
 * AIDEV-NOTE: A hit has no damage and uses `wallHit`, so that `SimEvent` has no new type.
 */
export const updateMovables = (
  world: World,
  movables: readonly Movable[],
  trucks: readonly Truck[],
  before: Readonly<SimState>,
  { wall }: CombatTuning,
  events: SimEvent[]
): void => {
  for (let i = 0; i < movables.length; i++) {
    const movable = movables[i];
    const { body, state, tuning } = movable;
    body.translation(state.pos);
    body.rotation(state.rot);
    body.linvel(state.vel);
    if (body.isSleeping()) continue;
    const collider = body.collider(0);
    for (let j = 0; j < trucks.length; j++) {
      const truck = trucks[j];
      setDifference(truck.state.pos, state.pos, relative);
      if (dot(relative, relative) > REACH * REACH) continue;
      setDifference(before.trucks[j].vel, before.movables[i].vel, relative);
      contact.closing = 0;
      contact.impulse = 0;
      contact.upright = 0;
      copyVec(state.pos, contact.pos);
      for (let k = 0; k < truck.body.numColliders(); k++) {
        world.contactPair(truck.body.collider(k), collider, addManifold);
      }
      if (
        tuning.crushable &&
        !state.crushed &&
        (contact.upright > obstacles.crush.minNormalY ||
          standsOn(truck, collider))
      ) {
        crushMovable(movable);
      }
      if (contact.closing < wall.soundMinSpeed) continue;
      events.push({
        t: "wallHit",
        e: truck.state.id,
        dmg: 0,
        impulse: contact.impulse,
        pos: { ...contact.pos },
      });
    }
  }
};
