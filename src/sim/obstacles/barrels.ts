import RAPIER, {
  type RigidBody,
  type World,
} from "@dimforge/rapier3d-deterministic-compat";

import obstacles from "@/data/obstacles.json";
import { roundFloorHeight } from "@/lib/round-arena";

import { type ArenaData } from "../arena";
import { LIGHT_GROUPS } from "../collision-groups";
import { DT } from "../constants";
import { copyQuat, copyVec, length, setDifference } from "../math/vec";
import {
  type BarrelState,
  type SimEvent,
  type SimState,
  type Vec3,
} from "../types";
import { type Truck } from "../vehicle/truck";

import { type Movable } from "./movables";
import { hurt, pushTrapHit } from "./traps";

type ContactManifold = Parameters<Parameters<World["contactPair"]>[2]>[0];

/** An explosive barrel: its body, and its state in `SimState.curr`. */
export interface Barrel {
  body: RigidBody;
  state: BarrelState;
}

const tuning = obstacles.traps.barrel;
/** A truck and a barrel with a larger distance cannot touch. In meters. */
const REACH = 6;

const offset: Vec3 = { x: 0, y: 0, z: 0 };
const impulse: Vec3 = { x: 0, y: 0, z: 0 };
const contact = { impulse: 0 };

const ticks = (seconds: number): number => Math.round(seconds / DT);

export const createBarrelStates = (
  { barrels = [], round }: ArenaData,
  truckCount: number
): BarrelState[] =>
  barrels.map(({ x, z }, i) => {
    const floor = round ? roundFloorHeight(round, Math.sqrt(x * x + z * z)) : 0;
    return {
      pos: { x, y: floor + tuning.height / 2, z },
      rot: { x: 0, y: 0, z: 0, w: 1 },
      phase: "idle",
      fuseTicks: 0,
      by: 0,
      root: i,
      chainShares: Array.from({ length: truckCount }, () => 0),
    };
  });

/** A truck pushes the barrel away. The wheels do not climb it, as with the light movables. */
export const createBarrel = (world: World, state: BarrelState): Barrel => {
  const { x, y, z } = state.pos;
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setLinearDamping(tuning.linearDamping)
      .setAngularDamping(tuning.angularDamping)
  );
  world.createCollider(
    RAPIER.ColliderDesc.cylinder(tuning.height / 2, tuning.radius)
      .setMass(tuning.massKg)
      .setFriction(tuning.friction)
      .setRestitution(tuning.restitution)
      .setCollisionGroups(LIGHT_GROUPS),
    body
  );
  return { body, state };
};

export const copyBarrels = (
  from: readonly BarrelState[],
  out: readonly BarrelState[]
): void => {
  for (let i = 0; i < from.length; i++) {
    copyVec(from[i].pos, out[i].pos);
    copyQuat(from[i].rot, out[i].rot);
    out[i].phase = from[i].phase;
    out[i].fuseTicks = from[i].fuseTicks;
    out[i].by = from[i].by;
    out[i].root = from[i].root;
    for (let j = 0; j < from[i].chainShares.length; j++) {
      out[i].chainShares[j] = from[i].chainShares[j];
    }
  }
};

const addManifold = (manifold: ContactManifold): void => {
  for (let i = 0; i < manifold.numContacts(); i++) {
    contact.impulse += manifold.contactImpulse(i);
  }
};

const light = (
  state: BarrelState,
  fuseSeconds: number,
  by: number,
  root: number
): void => {
  state.phase = "lit";
  state.fuseTicks = ticks(fuseSeconds);
  state.by = by;
  state.root = root;
};

/** A fast truck that touches the barrel lights it. The speed is from before the step. */
const checkContact = (
  world: World,
  { body, state }: Barrel,
  index: number,
  trucks: readonly Truck[],
  before: Readonly<SimState>,
  events: SimEvent[]
): void => {
  const collider = body.collider(0);
  for (let i = 0; i < trucks.length; i++) {
    const truck = trucks[i];
    if (length(before.trucks[i].vel) < tuning.minSpeed) continue;
    setDifference(truck.state.pos, state.pos, offset);
    if (length(offset) > REACH) continue;
    contact.impulse = 0;
    for (let k = 0; k < truck.body.numColliders(); k++) {
      world.contactPair(truck.body.collider(k), collider, addManifold);
    }
    if (contact.impulse <= 0) continue;
    const { id, rammedBy, rammedTicks } = truck.state;
    light(state, tuning.fuseSeconds, rammedTicks > 0 ? rammedBy : id, index);
    // For the sound only, as with the movables.
    events.push({
      t: "wallHit",
      e: id,
      dmg: 0,
      impulse: contact.impulse,
      pos: { ...state.pos },
    });
    return;
  }
};

const hitTruck = (
  truck: Truck,
  index: number,
  { pos, by }: Readonly<BarrelState>,
  /** The shares of max HP that this chain took from each truck. */
  chainShares: number[],
  trucks: readonly Truck[],
  shieldShare: number,
  events: SimEvent[]
): void => {
  const { state, body } = truck;
  const { fullRadius, radiusMeters, damageShare, maxChainShare } = tuning;
  setDifference(state.pos, pos, offset);
  const distance = length(offset);
  if (distance >= radiusMeters) return;
  const near = Math.min(
    1,
    (radiusMeters - distance) / (radiusMeters - fullRadius)
  );

  const flat = Math.sqrt(offset.x * offset.x + offset.z * offset.z) || 1;
  const push = tuning.pushSpeed * near * body.mass();
  impulse.x = (offset.x / flat) * push;
  impulse.y = push * tuning.upShare;
  impulse.z = (offset.z / flat) * push;
  body.applyImpulse(impulse, true);

  if (state.hp === 0) return;
  const share = Math.min(
    damageShare * near,
    maxChainShare - chainShares[index]
  );
  if (share <= 0) return;
  chainShares[index] += share;
  const damage = state.maxHp * share;
  const lost = hurt(truck, by, damage, trucks, shieldShare, events);
  pushTrapHit("barrel", state.id, by, lost, state.pos, events);
};

/** The explosion throws the light obstacles away. */
const throwMovable = (
  { body, state, tuning: { light: isLight } }: Movable,
  center: Readonly<Vec3>
): void => {
  if (!isLight) return;
  setDifference(state.pos, center, offset);
  const distance = length(offset);
  if (distance >= tuning.radiusMeters) return;
  const flat = Math.sqrt(offset.x * offset.x + offset.z * offset.z) || 1;
  const speed = tuning.pushSpeed * (1 - distance / tuning.radiusMeters);
  const push = speed * tuning.debrisPush * body.mass();
  impulse.x = (offset.x / flat) * push;
  impulse.y = push / 2;
  impulse.z = (offset.z / flat) * push;
  body.applyImpulse(impulse, true);
};

const explode = (
  barrels: readonly Barrel[],
  { body, state }: Barrel,
  trucks: readonly Truck[],
  movables: readonly Movable[],
  shieldShare: number,
  events: SimEvent[]
): void => {
  state.phase = "gone";
  // AIDEV-NOTE: Off, not removed. The body keeps its handle, so `Sim.load` can find it again.
  body.setEnabled(false);
  events.push({ t: "explosion", by: state.by, pos: { ...state.pos } });
  const { chainShares } = barrels[state.root].state;
  for (let i = 0; i < trucks.length; i++) {
    hitTruck(trucks[i], i, state, chainShares, trucks, shieldShare, events);
  }
  for (const movable of movables) throwMovable(movable, state.pos);
  for (const { state: other } of barrels) {
    if (other.phase !== "idle") continue;
    setDifference(other.pos, state.pos, offset);
    if (length(offset) > tuning.chainRadius) continue;
    light(other, tuning.chainSeconds, state.by, state.root);
  }
};

/**
 * The fuses first, and then all explosions, in the order of the arena data. A barrel that an explosion lights starts its
 * fuse in the next tick. Call it after `updateTraps`, which records the last ram of each truck.
 */
export const updateBarrels = (
  world: World,
  barrels: readonly Barrel[],
  trucks: readonly Truck[],
  movables: readonly Movable[],
  before: Readonly<SimState>,
  shieldShare: number,
  events: SimEvent[]
): void => {
  for (let i = 0; i < barrels.length; i++) {
    const { body, state } = barrels[i];
    if (state.phase === "gone") continue;
    body.translation(state.pos);
    body.rotation(state.rot);
    if (state.phase === "lit") state.fuseTicks -= 1;
    else checkContact(world, barrels[i], i, trucks, before, events);
  }
  for (const barrel of barrels) {
    if (barrel.state.phase === "lit" && barrel.state.fuseTicks <= 0) {
      explode(barrels, barrel, trucks, movables, shieldShare, events);
    }
  }
};
