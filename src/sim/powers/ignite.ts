import { type CombatTuning } from "../combat/damage";
import { damageTruck } from "../combat/resolve-hits";
import { DT } from "../constants";
import {
  type EntityId,
  type SimEvent,
  type SimState,
  type TruckState,
} from "../types";
import { type Truck } from "../vehicle/truck";

const ticks = (seconds: number): number => Math.round(seconds / DT);

/**
 * Sets the truck on fire for `fireTicks`. A longer fire on the truck stays. Returns false for a truck that cannot burn:
 * a wreck, a frozen truck and the owner of the fire.
 */
// AIDEV-NOTE: The later end wins, then the lower owner id. Thus the order of the hits in a tick does not change the result.
const setOnFire = (
  state: TruckState,
  owner: EntityId,
  fireTicks: number
): boolean => {
  if (state.hp === 0 || state.frozenTicks > 0 || state.id === owner) {
    return false;
  }
  const wins =
    fireTicks > state.fireTicks ||
    (fireTicks === state.fireTicks && owner < state.fireOwner);
  if (wins) {
    state.fireTicks = fireTicks;
    state.fireOwner = owner;
  }
  return true;
};

/** A punch of a truck in the active time of Ignite. The event shows only a new fire. */
const firePunch = (
  attacker: Truck,
  target: Truck,
  dmg: number,
  targetBurned: boolean,
  events: SimEvent[]
): void => {
  const { ignite } = attacker.tuning;
  const { id, hp, powerTicks } = attacker.state;
  if (!ignite || hp === 0 || dmg < ignite.minDamage) return;
  // The telegraph is the time before the last `activeSeconds`.
  if (powerTicks === 0 || powerTicks > ticks(ignite.activeSeconds)) return;
  const burns = setOnFire(target.state, id, ticks(ignite.burnSeconds));
  if (!burns || targetBurned) return;
  events.push({
    t: "power",
    e: id,
    power: "ignite",
    pos: { ...target.state.pos },
    radius: ignite.radius,
  });
};

/** A crash passes the fire of `source` on to `target`, for the time that remains. `before` is from before this tick. */
const passFire = (
  trucks: readonly Truck[],
  source: Truck,
  target: Truck,
  before: Readonly<TruckState>,
  dmg: number
): void => {
  if (before.fireTicks === 0) return;
  const { ignite } = trucks[before.fireOwner - 1].tuning;
  if (!ignite?.spread || dmg < ignite.minDamage) return;
  if (before.fireTicks < ticks(ignite.spreadMinRemainingSeconds)) return;
  // A wreck and a truck that froze in this tick do not burn.
  if (source.state.hp === 0 || source.state.frozenTicks > 0) return;
  setOnFire(target.state, before.fireOwner, before.fireTicks);
};

/** Reads the first `count` events. The hits of Ignite trucks set fires, and the hits of burning trucks pass them on. */
// AIDEV-NOTE: The spread reads the fires from before this tick. A fire goes one truck far in a tick, in any order of the hits.
export const igniteTrucks = (
  trucks: readonly Truck[],
  prev: Readonly<SimState>,
  count: number,
  events: SimEvent[]
): void => {
  for (let i = 0; i < count; i++) {
    const event = events[i];
    if (event.t !== "hit") continue;
    const a = trucks[event.a - 1];
    const b = trucks[event.b - 1];
    const beforeA = prev.trucks[event.a - 1];
    const beforeB = prev.trucks[event.b - 1];
    firePunch(a, b, event.dmg, beforeB.fireTicks > 0, events);
    if (beforeB.fireTicks === 0) passFire(trucks, a, b, beforeA, event.dmg);
    if (beforeA.fireTicks === 0) passFire(trucks, b, a, beforeB, event.dmg);
  }
};

/** The fire damages its truck, and its owner gets the damage. The fire ends when the truck is a wreck. */
export const applyFire = (
  trucks: readonly Truck[],
  { powerups }: CombatTuning,
  events: SimEvent[]
): void => {
  for (const truck of trucks) {
    const { state } = truck;
    if (state.fireTicks === 0) continue;
    const owner = trucks[state.fireOwner - 1];
    const share = owner.tuning.ignite?.damageShare ?? 0;
    const before = state.hp;
    damageTruck(
      truck,
      state.maxHp * share * DT,
      powerups.shieldDamageShare,
      events,
      owner
    );
    owner.state.fireDealt += before - state.hp;
    state.fireTicks = state.hp === 0 ? 0 : state.fireTicks - 1;
  }
};
