import { type Collider, type World } from "@dimforge/rapier3d-compat";

import { DT } from "../constants";
import {
  copyVec,
  dot,
  forwardOf,
  leftOf,
  length,
  setDifference,
  upOf,
} from "../math/vec";
import { braceShareOf } from "../powers/brace";
import { releaseSting } from "../powers/sting";
import {
  type SimEvent,
  type SimState,
  type TruckState,
  type Vec3,
} from "../types";
import { isFrontWheel, type Truck, WHEEL_COUNT } from "../vehicle/truck";

import { type CombatTuning, hitDamage } from "./damage";

type ContactManifold = Parameters<Parameters<World["contactPair"]>[2]>[0];

/** Trucks with a larger distance between their centers cannot touch. In meters. */
const REACH = 8;

// Scratch objects. Each function fills them before it reads them.
const left: Vec3 = { x: 0, y: 0, z: 0 };
const up: Vec3 = { x: 0, y: 0, z: 0 };
const forward: Vec3 = { x: 0, y: 0, z: 0 };
const normal: Vec3 = { x: 0, y: 0, z: 0 };
const point: Vec3 = { x: 0, y: 0, z: 0 };
/** The contact that stops the most speed. `startSearch` clears it, and `addManifold` fills it. */
const contact = {
  /** Input: the velocity of the first object relative to the second one, before the step. */
  velocity: { x: 0, y: 0, z: 0 },
  /** Input: a contact with a larger vertical part does not count. */
  maxNormalY: 1,
  /** The speed along `normal`. 0 if there is no contact. */
  closing: 0,
  /** From the first object to the second one. */
  normal: { x: 0, y: 0, z: 0 },
  pos: { x: 0, y: 0, z: 0 },
  /** The sum of all contacts. */
  impulse: 0,
};

const clampShare = (value: number): number => Math.min(1, Math.max(0, value));

/** `contact.velocity` must have its value before the search. */
const startSearch = (pos: Readonly<Vec3>, maxNormalY: number): void => {
  contact.maxNormalY = maxNormalY;
  contact.closing = 0;
  contact.impulse = 0;
  copyVec(pos, contact.pos);
};

const addManifold = (manifold: ContactManifold, flipped: boolean): void => {
  let impulse = 0;
  for (let i = 0; i < manifold.numContacts(); i++) {
    impulse += manifold.contactImpulse(i);
  }
  // Without an impulse, the shapes are only near each other.
  if (impulse <= 0) return;

  manifold.normal(normal);
  if (Math.abs(normal.y) > contact.maxNormalY) return;
  contact.impulse += impulse;
  const sign = flipped ? -1 : 1;
  const closing = sign * dot(contact.velocity, normal);
  if (closing <= contact.closing) return;
  contact.closing = closing;
  contact.normal.x = sign * normal.x;
  contact.normal.y = sign * normal.y;
  contact.normal.z = sign * normal.z;
  if (manifold.numSolverContacts() > 0) {
    manifold.solverContactPoint(0, contact.pos);
  }
};

/** The lowest point (`sign` = -1) or the highest point (`sign` = 1) of a truck. */
const extremeY = (
  { wheelX, wheelY, wheelZ, wheelRadius, shell }: Truck["tuning"]["body"],
  { pos, rot, wheels }: Readonly<TruckState>,
  sign: 1 | -1
): number => {
  leftOf(rot, left);
  upOf(rot, up);
  forwardOf(rot, forward);
  let extreme = -Infinity;
  for (const [x, y, z] of shell) {
    const side = Math.abs(x * left.y);
    extreme = Math.max(extreme, side + sign * (y * up.y + z * forward.y));
  }
  const radius = wheelRadius * Math.sqrt(Math.max(0, 1 - left.y * left.y));
  const side = Math.abs(wheelX * left.y);
  for (let i = 0; i < WHEEL_COUNT; i++) {
    const y = wheelY - wheels[i].suspensionLength;
    const z = isFrontWheel(i) ? wheelZ : -wheelZ;
    const center = y * up.y + z * forward.y;
    extreme = Math.max(extreme, side + sign * center + radius);
  }
  return pos.y + sign * extreme;
};

/** The ray of a wheel touches the other truck before the colliders do. Then this writes the point to `contact.pos`. */
const standsOn = ({ vehicle }: Truck, other: Truck): boolean => {
  for (let i = 0; i < WHEEL_COUNT; i++) {
    const ground = vehicle.wheelGroundObject(i)?.parent();
    if (ground?.handle !== other.body.handle) continue;
    if (!vehicle.wheelContactPoint(i, point)) continue;
    copyVec(point, contact.pos);
    return true;
  }
  return false;
};

const isCrush = (
  attacker: Truck,
  defender: Truck,
  attackerBefore: Readonly<TruckState>,
  defenderBefore: Readonly<TruckState>,
  tuning: CombatTuning["crush"]
): boolean => {
  if (attackerBefore.vel.y > -tuning.minFallSpeed) return false;
  // AIDEV-NOTE: The center of the chassis, not its lowest point. A wheel that hangs past the roof edge is lower than the roof.
  const roof = extremeY(defender.tuning.body, defenderBefore, 1);
  if (attackerBefore.pos.y < roof - tuning.roofToleranceM) return false;
  const fromAbove =
    contact.closing > 0 && Math.abs(contact.normal.y) > tuning.minNormalY;
  return fromAbove || standsOn(attacker, defender);
};

export const damageTruck = (
  { state }: Truck,
  damage: number,
  /** `powerups.shieldDamageShare`. */
  shieldShare: number,
  events: SimEvent[],
  attacker?: Truck
): void => {
  if (state.hp === 0) return;
  const share = state.shieldTicks > 0 ? shieldShare : 1;
  state.hp = Math.max(0, state.hp - damage * share);
  if (state.hp > 0) return;
  // The assists do not run for a wreck, so nothing else ends these states.
  state.boostActive = false;
  state.airSteer = 0;
  state.selfRightPhase = "idle";
  events.push({ t: "eliminated", e: state.id, by: attacker?.state.id });
};

const pushHit = (
  attacker: Truck,
  defender: Truck,
  dmg: number,
  crush: boolean,
  events: SimEvent[]
): void => {
  events.push({
    t: "hit",
    a: attacker.state.id,
    b: defender.state.id,
    dmg,
    impulse: contact.impulse,
    crush,
    pos: { ...contact.pos },
  });
};

const massRatio = (attacker: Truck, defender: Truck): number =>
  attacker.tuning.body.massKg / defender.tuning.body.massKg;

const crush = (
  attacker: Truck,
  defender: Truck,
  { damage, crush: tuning, powerups }: CombatTuning,
  events: SimEvent[]
): void => {
  // The full speed counts, because the attacker hits the roof at a small angle.
  const speed = length(contact.velocity);
  const dmg =
    hitDamage(speed, 0, 1, massRatio(attacker, defender), damage) *
    tuning.multiplier;
  pushHit(attacker, defender, dmg, true, events);
  damageTruck(defender, dmg, powerups.shieldDamageShare, events, attacker);
};

/** The hit truck flies away from the attacker, and a little up. `sign` gives the direction to the defender. */
const knockBack = (
  { body }: Truck,
  dmg: number,
  sign: 1 | -1,
  { speedPerDamage, maxSpeed, upShare }: CombatTuning["knockback"]
): void => {
  const speed = Math.min(maxSpeed, dmg * speedPerDamage) * body.mass();
  point.x = sign * contact.normal.x * speed;
  point.y = Math.abs(contact.normal.y) * speed + upShare * speed;
  point.z = sign * contact.normal.z * speed;
  body.applyImpulse(point, true);
};

/**
 * The armor of Brace takes a part of a ram, and gives a part of that back to the attacker.
 * AIDEV-NOTE: The reflected damage is not a hit. It triggers no power, it is not reflected again, and it never
 * eliminates. Thus a truck that only waits cannot win. For two trucks with armor, the ram of the lower id is first.
 */
const brace = (
  attacker: Truck,
  defender: Truck,
  dmg: number,
  share: number,
  shieldShare: number,
  events: SimEvent[]
): void => {
  const { brace: tuning } = defender.tuning;
  if (!tuning) return;
  // The stronger protection counts, not the product of the shield and the armor.
  const shielded = defender.state.shieldTicks > 0 ? shieldShare : 1;
  damageTruck(defender, dmg * Math.min(share, shielded), 1, events, attacker);
  const reflected = dmg * (1 - share) * tuning.reflectShare;
  const limit = Math.max(0, attacker.state.hp - 1);
  damageTruck(attacker, Math.min(reflected, limit), shieldShare, events);
  if (dmg < tuning.minDamage) return;
  events.push({
    t: "power",
    e: defender.state.id,
    power: "brace",
    pos: { ...contact.pos },
    radius: 0,
  });
};

/** `share` is the part of the closing speed that comes from the attacker. `sign` gives the direction to the defender. */
const ram = (
  attacker: Truck,
  defender: Truck,
  attackerBefore: Readonly<TruckState>,
  defenderBefore: Readonly<TruckState>,
  share: number,
  sign: 1 | -1,
  { damage: tuning, knockback, powerups }: CombatTuning,
  events: SimEvent[]
): void => {
  if (share === 0) return;
  forwardOf(attackerBefore.rot, forward);
  const nose = clampShare(sign * dot(forward, contact.normal));
  forwardOf(defenderBefore.rot, forward);
  const side = 1 - Math.abs(dot(forward, contact.normal));
  const ratio = massRatio(attacker, defender);
  const punch = share * hitDamage(contact.closing, nose, side, ratio, tuning);
  const dmg =
    punch *
    releaseSting(
      attacker,
      attackerBefore,
      defenderBefore,
      punch,
      contact.pos,
      events
    );
  pushHit(attacker, defender, dmg, false, events);
  const { shieldDamageShare } = powerups;
  const braced = braceShareOf(defender);
  if (braced < 1) {
    brace(attacker, defender, dmg, braced, shieldDamageShare, events);
  } else damageTruck(defender, dmg, shieldDamageShare, events, attacker);
  damageTruck(
    attacker,
    dmg * tuning.selfShare * (1 - nose),
    shieldDamageShare,
    events
  );
  knockBack(defender, dmg, sign, knockback);
};

/** Returns true if the pair had a hit. */
const resolvePair = (
  world: World,
  a: Truck,
  b: Truck,
  beforeA: Readonly<TruckState>,
  beforeB: Readonly<TruckState>,
  tuning: CombatTuning,
  events: SimEvent[]
): boolean => {
  setDifference(beforeA.pos, beforeB.pos, point);
  if (length(point) > REACH) return false;

  setDifference(beforeA.vel, beforeB.vel, contact.velocity);
  startSearch(beforeB.pos, 1);
  for (let i = 0; i < a.body.numColliders(); i++) {
    for (let j = 0; j < b.body.numColliders(); j++) {
      world.contactPair(a.body.collider(i), b.body.collider(j), addManifold);
    }
  }

  if (isCrush(a, b, beforeA, beforeB, tuning.crush)) {
    crush(a, b, tuning, events);
    return true;
  }
  if (isCrush(b, a, beforeB, beforeA, tuning.crush)) {
    crush(b, a, tuning, events);
    return true;
  }
  if (contact.closing <= tuning.damage.minClosingSpeed) return false;
  const share = clampShare(dot(beforeA.vel, contact.normal) / contact.closing);
  ram(a, b, beforeA, beforeB, share, 1, tuning, events);
  ram(b, a, beforeB, beforeA, 1 - share, -1, tuning, events);
  return true;
};

const pushWallHit = (truck: Truck, dmg: number, events: SimEvent[]): void => {
  events.push({
    t: "wallHit",
    e: truck.state.id,
    dmg,
    impulse: contact.impulse,
    pos: { ...contact.pos },
  });
};

/** Returns true if the truck hit a wall. A wall has no id, so the event is `wallHit` and not `hit`. */
const resolveWall = (
  world: World,
  truck: Truck,
  before: Readonly<TruckState>,
  obstacles: readonly Collider[],
  { damage, wall, powerups }: CombatTuning,
  events: SimEvent[]
): boolean => {
  if (length(before.vel) < wall.soundMinSpeed) return false;
  copyVec(before.vel, contact.velocity);
  startSearch(before.pos, wall.maxNormalY);
  for (let i = 0; i < truck.body.numColliders(); i++) {
    for (const obstacle of obstacles) {
      world.contactPair(truck.body.collider(i), obstacle, addManifold);
    }
  }
  if (contact.closing < wall.soundMinSpeed) return false;
  // AIDEV-NOTE: A slow hit is for the sound only: no damage and no cooldown, so the match result does not change.
  if (contact.closing < wall.minSpeed) {
    pushWallHit(truck, 0, events);
    return false;
  }
  forwardOf(before.rot, forward);
  const side = 1 - Math.abs(dot(forward, contact.normal));
  const dmg = wall.share * hitDamage(contact.closing, 1, side, 1, damage);
  pushWallHit(truck, dmg, events);
  damageTruck(truck, dmg, powerups.shieldDamageShare, events);
  return true;
};

/**
 * Finds the contacts of the last physics step, and changes the HP. `before` is the state before the step, because the
 * speed after the step is already lower. `trucks` is in ascending `EntityId` order.
 * AIDEV-NOTE: This reads the contacts and does not use the collision events of Rapier. The events need a flag on each
 * collider, and that flag changes the golden hash.
 */
export const resolveHits = (
  world: World,
  trucks: readonly Truck[],
  obstacles: readonly Collider[],
  before: Readonly<SimState>,
  tuning: CombatTuning,
  events: SimEvent[]
): void => {
  const cooldown = Math.round(tuning.damage.cooldownSeconds / DT);
  for (let i = 0; i < trucks.length; i++) {
    const a = trucks[i];
    const cooldowns = a.state.hitCooldowns;
    for (let j = i; j < trucks.length; j++) {
      if (cooldowns[j] > 0) {
        cooldowns[j] -= 1;
        continue;
      }
      const b = trucks[j];
      if (a.state.hp === 0 || b.state.hp === 0) continue;
      const beforeA = before.trucks[i];
      const hit =
        i === j
          ? resolveWall(world, a, beforeA, obstacles, tuning, events)
          : resolvePair(world, a, b, beforeA, before.trucks[j], tuning, events);
      if (hit) cooldowns[j] = cooldown;
    }
  }
};
