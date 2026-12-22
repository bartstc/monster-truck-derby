import { type CombatTuning } from "../combat/damage";
import { damageTruck } from "../combat/resolve-hits";
import { DT } from "../constants";
import {
  type InputCommand,
  type PowerId,
  type SimEvent,
  type SimState,
  type TrailState,
  type EntityId,
  type TruckState,
  type Vec3,
} from "../types";
import { POISON_SLOTS, type Truck, type TruckTuning } from "../vehicle/truck";

import { applyFire, igniteTrucks } from "./ignite";

const ticks = (seconds: number): number => Math.round(seconds / DT);

/** The number of trail segments in the sim. When all are used, a new segment replaces the oldest. */
export const TRAIL_SLOTS = 64;

export const createTrails = (): TrailState[] =>
  Array.from({ length: TRAIL_SLOTS }, () => ({
    owner: 0,
    power: "cryo",
    x: 0,
    z: 0,
    ticks: 0,
  }));

export const copyTrails = (
  from: readonly TrailState[],
  out: TrailState[]
): void => {
  for (let i = 0; i < from.length; i++) {
    const a = from[i];
    const b = out[i];
    b.owner = a.owner;
    b.power = a.power;
    b.x = a.x;
    b.z = a.z;
    b.ticks = a.ticks;
  }
};

/** The power of a type, or `undefined`. A type has one power at most. */
export const powerOf = (tuning: TruckTuning): PowerId | undefined => {
  if (tuning.thunder) return "thunder";
  if (tuning.emp) return "emp";
  if (tuning.cryo) return "cryo";
  if (tuning.drain) return "drain";
  if (tuning.toxic) return "toxic";
  if (tuning.stampede) return "stampede";
  if (tuning.ignite) return "ignite";
  return undefined;
};

/** The full cooldown of the power of a type, in seconds. 0 without a power. */
export const cooldownOf = (tuning: TruckTuning): number =>
  (
    tuning.thunder ??
    tuning.emp ??
    tuning.cryo ??
    tuning.drain ??
    tuning.toxic ??
    tuning.stampede ??
    tuning.ignite
  )?.cooldownSeconds ?? 0;

/** The time from the press to the end of a load, a charge or an active time, in seconds. */
export const activeSecondsOf = (tuning: TruckTuning): number =>
  tuning.thunder?.loadSeconds ??
  tuning.emp?.chargeSeconds ??
  tuning.cryo?.activeSeconds ??
  tuning.drain?.loadSeconds ??
  tuning.toxic?.activeSeconds ??
  tuning.stampede?.loadSeconds ??
  (tuning.ignite
    ? tuning.ignite.telegraphSeconds + tuning.ignite.activeSeconds
    : 0);

const pushPower = (
  state: Readonly<TruckState>,
  power: PowerId,
  radius: number,
  events: SimEvent[]
): void => {
  events.push({
    t: "power",
    e: state.id,
    power,
    pos: { ...state.pos },
    radius,
  });
};

/** Starts the power of the truck, if the command asks for it and the power is ready. */
export const startPower = (
  { state, tuning }: Truck,
  command: Readonly<InputCommand>,
  events: SimEvent[]
): void => {
  const power = powerOf(tuning);
  if (!power || !command.power) return;
  if (state.powerTicks > 0 || state.powerCooldownTicks > 0) return;
  if (state.powerLockTicks > 0) return;
  state.powerTicks = ticks(activeSecondsOf(tuning));
  // A trail power and Venom Strike start at once. The event shows the start.
  if (power === "cryo" || power === "toxic") pushPower(state, power, 0, events);
};

const stun = (truck: Truck, seconds: number, immuneSeconds: number): void => {
  const { state } = truck;
  if (state.hp === 0 || state.stunImmuneTicks > 0) return;
  state.stunTicks = ticks(seconds);
  state.stunImmuneTicks = ticks(seconds + immuneSeconds);
  // The commands are neutral, so the boost also ends.
  state.boostActive = false;
};

const slow = (state: TruckState, share: number, seconds: number): void => {
  const t = ticks(seconds);
  if (state.slowTicks === 0 || share >= state.slowShare)
    state.slowShare = share;
  if (t > state.slowTicks) state.slowTicks = t;
};

const inRange = (
  a: Readonly<TruckState>,
  x: number,
  z: number,
  radius: number
): boolean => {
  const dx = a.pos.x - x;
  const dz = a.pos.z - z;
  return dx * dx + dz * dz <= radius * radius;
};

/** A hit of a loaded Thunder truck releases the lightning at the target. */
const releaseThunder = (
  trucks: readonly Truck[],
  attacker: Truck,
  targetId: number,
  immuneSeconds: number,
  events: SimEvent[]
): void => {
  const { thunder } = attacker.tuning;
  if (!thunder) return;
  const target = trucks[targetId - 1];
  const { pos } = target.state;
  for (const other of trucks) {
    if (other === attacker) continue;
    if (!inRange(other.state, pos.x, pos.z, thunder.radius)) continue;
    stun(other, thunder.stunSeconds, immuneSeconds);
  }
  attacker.state.powerTicks = 0;
  attacker.state.powerCooldownTicks = ticks(thunder.cooldownSeconds);
  events.push({
    t: "power",
    e: attacker.state.id,
    power: "thunder",
    pos: { ...pos },
    radius: thunder.radius,
  });
};

/** The scratch vector of a push. */
const impulse: Vec3 = { x: 0, y: 0, z: 0 };

/** Gives `truck` the speed `speed` away from the point (x, z), and a little up. */
const push = (
  { state, body }: Truck,
  x: number,
  z: number,
  speed: number,
  upShare: number
): void => {
  const dx = state.pos.x - x;
  const dz = state.pos.z - z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  if (distance === 0) return;
  const scale = (speed * body.mass()) / distance;
  impulse.x = dx * scale;
  impulse.y = speed * upShare * body.mass();
  impulse.z = dz * scale;
  body.applyImpulse(impulse, true);
};

/** A hit of a loaded Mammoth pushes the target away from the attacker, and the trucks near the target away from it. */
const releaseStampede = (
  trucks: readonly Truck[],
  attacker: Truck,
  targetId: number,
  events: SimEvent[]
): void => {
  const { stampede } = attacker.tuning;
  if (!stampede) return;
  const target = trucks[targetId - 1];
  const { pos } = target.state;
  const { x, z } = attacker.state.pos;
  if (target.state.hp > 0) {
    push(target, x, z, stampede.targetSpeed, stampede.upShare);
  }
  for (const other of trucks) {
    if (other === attacker || other === target || other.state.hp === 0) {
      continue;
    }
    if (!inRange(other.state, pos.x, pos.z, stampede.radius)) continue;
    push(other, pos.x, pos.z, stampede.areaSpeed, stampede.upShare);
  }
  attacker.state.powerTicks = 0;
  attacker.state.powerCooldownTicks = ticks(stampede.cooldownSeconds);
  events.push({
    t: "power",
    e: attacker.state.id,
    power: "stampede",
    pos: { ...pos },
    radius: stampede.radius,
  });
};

/** The truck that applied the first poison stack of the truck, or 0 when the truck has no poison. */
export const poisonOwnerOf = (state: Readonly<TruckState>): EntityId => {
  for (let i = 0; i < POISON_SLOTS; i++) {
    if (state.poisonTicks[i] > 0) return state.poisonOwners[i];
  }
  return 0;
};

/**
 * Heals the truck, but not when it has poison. Returns the stopped heal, and the caller gives it to the poison owner
 * (`healBlocked`). Returns 0 without poison.
 */
export const heal = (state: TruckState, amount: number): number => {
  const healed = Math.min(state.maxHp, state.hp + amount) - state.hp;
  if (poisonOwnerOf(state) > 0) return healed;
  state.hp += healed;
  return 0;
};

/** A hit of a Dracula truck with a loaded drain heals it. Poison stops the heal. */
const releaseDrain = (
  trucks: readonly Truck[],
  attacker: Truck,
  events: SimEvent[]
): void => {
  const { drain } = attacker.tuning;
  if (!drain) return;
  const { state } = attacker;
  if (state.hp > 0) {
    const blocked = heal(state, state.maxHp * drain.healShare);
    if (blocked > 0)
      trucks[poisonOwnerOf(state) - 1].state.healBlocked += blocked;
  }
  state.powerTicks = 0;
  state.powerCooldownTicks = ticks(drain.cooldownSeconds);
  pushPower(state, "drain", 0, events);
};

/** A punch in Cryo Mode chills the target. A second punch while the chill lasts freezes it. */
const cryoPunch = (attacker: Truck, target: Truck): void => {
  const { cryo } = attacker.tuning;
  if (!cryo) return;
  const { state } = target;
  if (state.hp === 0) return;
  if (state.chillTicks > 0 && state.freezeImmuneTicks === 0) {
    state.frozenTicks = ticks(cryo.freezeSeconds);
    state.freezeImmuneTicks = ticks(
      cryo.freezeSeconds + cryo.freezeImmuneSeconds
    );
    state.chillTicks = 0;
    state.fireTicks = 0;
    state.boostActive = false;
    return;
  }
  state.chillTicks = ticks(cryo.chillSeconds);
  slow(state, cryo.chillShare, cryo.chillSeconds);
};

/** A new stack in a free slot, or in the slot of the stack that ends first. */
const poison = (target: TruckState, owner: EntityId, seconds: number): void => {
  if (target.hp === 0) return;
  let slot = 0;
  for (let i = 1; i < POISON_SLOTS; i++) {
    if (target.poisonTicks[i] < target.poisonTicks[slot]) slot = i;
  }
  target.poisonTicks[slot] = ticks(seconds);
  target.poisonOwners[slot] = owner;
};

/** A punch in Venom Strike poisons the target, and splashes one stack to each other truck near the target. */
// AIDEV-NOTE: Only a landed punch splashes, so the poison does not spread in a chain.
const venomPunch = (
  trucks: readonly Truck[],
  attacker: Truck,
  target: Truck,
  events: SimEvent[]
): void => {
  const { toxic } = attacker.tuning;
  if (!toxic || target.state.hp === 0) return;
  const id = attacker.state.id;
  const { pos } = target.state;
  poison(target.state, id, toxic.stackSeconds);
  for (const other of trucks) {
    if (other === attacker || other === target) continue;
    if (!inRange(other.state, pos.x, pos.z, toxic.splashRadius)) continue;
    poison(other.state, id, toxic.stackSeconds);
  }
  events.push({
    t: "power",
    e: id,
    power: "toxic",
    pos: { ...pos },
    radius: toxic.splashRadius,
  });
};

/** Each poison stack damages its truck, and its owner gets the damage. */
const applyPoison = (
  trucks: readonly Truck[],
  { powerups }: CombatTuning,
  events: SimEvent[]
): void => {
  for (const truck of trucks) {
    const { state } = truck;
    for (let i = 0; i < POISON_SLOTS; i++) {
      if (state.poisonTicks[i] === 0) continue;
      state.poisonTicks[i] -= 1;
      if (state.hp === 0) continue;
      const owner = trucks[state.poisonOwners[i] - 1];
      const share = owner.tuning.toxic?.damageShare ?? 0;
      const before = state.hp;
      damageTruck(
        truck,
        state.maxHp * share * DT,
        powerups.shieldDamageShare,
        events,
        owner
      );
      owner.state.poisonDealt += before - state.hp;
    }
  }
};

/** The pulse cancels the powers of the other trucks in range, locks them, and removes the other trails in range. */
const releaseEmp = (
  trucks: readonly Truck[],
  attacker: Truck,
  trails: TrailState[],
  events: SimEvent[]
): void => {
  const { emp } = attacker.tuning;
  if (!emp) return;
  const { pos } = attacker.state;
  for (const other of trucks) {
    if (other === attacker || other.state.hp === 0) continue;
    if (!inRange(other.state, pos.x, pos.z, emp.radius)) continue;
    const { state } = other;
    if (state.powerTicks > 0) {
      state.powerTicks = 0;
      state.powerCooldownTicks = ticks(cooldownOf(other.tuning));
    }
    state.powerLockTicks = ticks(emp.lockSeconds);
  }
  for (const trail of trails) {
    if (trail.ticks === 0 || trail.owner === attacker.state.id) continue;
    const dx = trail.x - pos.x;
    const dz = trail.z - pos.z;
    if (dx * dx + dz * dz <= emp.radius * emp.radius) trail.ticks = 0;
  }
  attacker.state.powerCooldownTicks = ticks(emp.cooldownSeconds);
  pushPower(attacker.state, "emp", emp.radius, events);
};

/** A new segment in a free slot, or in the slot of the oldest segment. */
const dropTrail = (
  trails: TrailState[],
  state: Readonly<TruckState>,
  power: PowerId,
  seconds: number
): void => {
  let slot = trails[0];
  for (const trail of trails) {
    if (trail.ticks < slot.ticks) slot = trail;
    if (slot.ticks === 0) break;
  }
  slot.owner = state.id;
  slot.power = power;
  slot.x = state.pos.x;
  slot.z = state.pos.z;
  slot.ticks = ticks(seconds);
};

/** The effect of the frost trail segments on the trucks. A truck gets the effect once in a tick. */
const applyTrails = (
  trucks: readonly Truck[],
  trails: readonly TrailState[]
): void => {
  for (const truck of trucks) {
    const { state } = truck;
    if (state.hp === 0) continue;
    let frostOwner = 0;
    for (const trail of trails) {
      if (trail.ticks === 0 || trail.owner === state.id) continue;
      const radius = trucks[trail.owner - 1].tuning.cryo?.trailRadius ?? 0;
      if (!inRange(state, trail.x, trail.z, radius)) continue;
      frostOwner ||= trail.owner;
    }
    const cryo = frostOwner > 0 ? trucks[frostOwner - 1].tuning.cryo : null;
    if (cryo) slow(state, cryo.trailSlowShare, cryo.trailSlowSeconds);
  }
};

const countDown = (state: TruckState): void => {
  if (state.stunTicks > 0) state.stunTicks -= 1;
  if (state.stunImmuneTicks > 0) state.stunImmuneTicks -= 1;
  if (state.powerCooldownTicks > 0) state.powerCooldownTicks -= 1;
  if (state.powerLockTicks > 0) state.powerLockTicks -= 1;
  if (state.chillTicks > 0) state.chillTicks -= 1;
  if (state.frozenTicks > 0) state.frozenTicks -= 1;
  if (state.freezeImmuneTicks > 0) state.freezeImmuneTicks -= 1;
  if (state.slowTicks > 0) state.slowTicks -= 1;
  if (state.slowTicks === 0) state.slowShare = 0;
};

/**
 * Releases the powers after the hits of this tick, applies the trails, and counts down the timers. Run it directly
 * after `resolveHits`. `prev` is the state before this tick. `trucks` is in ascending `EntityId` order, and the id of a truck is its index + 1.
 */
// AIDEV-NOTE: A loaded power (Thunder, Drain, Stampede) ends at a hit or at the end of the load. EMP releases at the end of
// its charge. Cryo drops trail segments while it is active. Toxic poisons with each punch while it is active. The Thunder stun does not end a power.
// Ignite has its own pass after the other hits, so a freeze of this tick is complete before it.
export const updatePowers = (
  trucks: readonly Truck[],
  prev: Readonly<SimState>,
  trails: TrailState[],
  combat: CombatTuning,
  events: SimEvent[]
): void => {
  // The loop pushes events, so it reads only the events of the hits.
  const count = events.length;
  for (let i = 0; i < count; i++) {
    const event = events[i];
    if (event.t !== "hit") continue;
    const attacker = trucks[event.a - 1];
    if (attacker.state.powerTicks === 0) continue;
    const { thunder, drain, cryo, stampede, toxic } = attacker.tuning;
    if (thunder && event.dmg >= thunder.minDamage) {
      const immune = combat.stun.immuneSeconds;
      releaseThunder(trucks, attacker, event.b, immune, events);
    }
    if (drain && event.dmg >= drain.minDamage) {
      releaseDrain(trucks, attacker, events);
    }
    if (stampede && event.dmg >= stampede.minDamage) {
      releaseStampede(trucks, attacker, event.b, events);
    }
    if (cryo && event.dmg >= cryo.minDamage) {
      cryoPunch(attacker, trucks[event.b - 1]);
    }
    if (toxic && event.dmg >= toxic.minDamage) {
      venomPunch(trucks, attacker, trucks[event.b - 1], events);
    }
  }
  igniteTrucks(trucks, prev, count, events);

  for (const trail of trails) if (trail.ticks > 0) trail.ticks -= 1;
  applyTrails(trucks, trails);
  applyPoison(trucks, combat, events);
  applyFire(trucks, combat, events);

  for (const truck of trucks) {
    const { state, tuning } = truck;
    countDown(state);
    if (state.powerTicks === 0) continue;
    state.powerTicks -= 1;
    const { cryo } = tuning;
    if (cryo && state.hp > 0) {
      const elapsed = ticks(cryo.activeSeconds) - state.powerTicks;
      if (elapsed % ticks(cryo.dropSeconds) === 1) {
        dropTrail(trails, state, "cryo", cryo.trailSeconds);
      }
    }
    if (state.powerTicks > 0) continue;
    if (tuning.emp) {
      releaseEmp(trucks, truck, trails, events);
      continue;
    }
    // The load time ends without a hit, or the active time ends.
    const loaded = tuning.thunder ?? tuning.drain ?? tuning.stampede;
    state.powerCooldownTicks = ticks(
      loaded
        ? loaded.cooldownSeconds * loaded.missCooldownShare
        : cooldownOf(tuning)
    );
  }
};
