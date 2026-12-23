import obstacles from "@/data/obstacles.json";
import { roundFloorHeight } from "@/lib/round-arena";

import { type ArenaData, type PitData, type SpikesData } from "../arena";
import { damageTruck } from "../combat/resolve-hits";
import { DT } from "../constants";
import {
  type EntityId,
  type SimEvent,
  type SimState,
  type TrapKind,
  type TruckState,
  type Vec3,
} from "../types";
import { type Truck } from "../vehicle/truck";

const tuning = obstacles.traps;

const ticks = (seconds: number): number => Math.round(seconds / DT);

const isInPit = (
  arena: Readonly<ArenaData>,
  pits: readonly Readonly<PitData>[],
  { x, y, z }: Readonly<Vec3>
): boolean => {
  for (const pit of pits) {
    const dx = x - pit.x;
    const dz = z - pit.z;
    if (dx * dx + dz * dz > pit.radius * pit.radius) continue;
    const { round } = arena;
    const floor = round ? roundFloorHeight(round, Math.sqrt(x * x + z * z)) : 0;
    return y - floor < tuning.pit.maxTruckHeight;
  }
  return false;
};

const isOnSpikes = (
  { x, z, normalX, normalZ, width }: Readonly<SpikesData>,
  pos: Readonly<Vec3>
): boolean => {
  const dx = pos.x - x;
  const dz = pos.z - z;
  return (
    Math.abs(dx * normalZ - dz * normalX) <= width / 2 &&
    Math.abs(dx * normalX + dz * normalZ) <= tuning.spikes.reach
  );
};

/** Gives the damage of a trap, and the credit for it. A truck gets no credit for its own damage. Returns the HP that the truck lost. */
export const hurt = (
  truck: Truck,
  by: EntityId,
  damage: number,
  trucks: readonly Truck[],
  shieldShare: number,
  events: SimEvent[]
): number => {
  const pusher = by > 0 && by !== truck.state.id ? trucks[by - 1] : undefined;
  const before = truck.state.hp;
  damageTruck(truck, damage, shieldShare, events, pusher);
  const lost = before - truck.state.hp;
  if (pusher) pusher.state.trapDealt += lost;
  return lost;
};

export const pushTrapHit = (
  trap: TrapKind,
  e: EntityId,
  by: EntityId,
  dmg: number,
  pos: Readonly<Vec3>,
  events: SimEvent[]
): void => {
  events.push({
    t: "trapHit",
    trap,
    e,
    by: by > 0 && by !== e ? by : undefined,
    dmg,
    pos: { ...pos },
  });
};

/** The fire restarts the burn in each tick, so two fires never add up. */
const updatePit = (
  truck: Truck,
  arena: Readonly<ArenaData>,
  trucks: readonly Truck[],
  shieldShare: number,
  events: SimEvent[]
): void => {
  const { state } = truck;
  const inside =
    arena.pits !== undefined && isInPit(arena, arena.pits, state.pos);
  if (!inside && state.pitTicks === 0) return;

  const started = state.pitTicks === 0;
  // A later ram takes the credit. After the ram time, the burn keeps the truck that pushed the victim in.
  if (state.rammedTicks > 0) state.pitBy = state.rammedBy;
  else if (started) state.pitBy = 0;
  state.pitTicks = inside ? ticks(tuning.pit.burnSeconds) : state.pitTicks - 1;

  const share = inside ? tuning.pit.damageShare : tuning.pit.burnShare;
  const damage = state.maxHp * share * DT;
  const lost = hurt(truck, state.pitBy, damage, trucks, shieldShare, events);
  if (started) {
    pushTrapHit("pit", state.id, state.pitBy, lost, state.pos, events);
  }
};

/** `before` is the state before the step, because the wall already stopped the truck. */
const hitSpikes = (
  truck: Truck,
  before: Readonly<TruckState>,
  spikes: readonly Readonly<SpikesData>[],
  pos: Readonly<Vec3>,
  trucks: readonly Truck[],
  shieldShare: number,
  events: SimEvent[]
): void => {
  const { state } = truck;
  if (state.hp === 0 || state.spikesTicks > 0) return;
  const { minSpeed, sharePerSpeed, maxShare, cooldownSeconds } = tuning.spikes;
  for (const section of spikes) {
    if (!isOnSpikes(section, pos)) continue;
    const { x, z } = before.vel;
    const speed = -(x * section.normalX + z * section.normalZ);
    if (speed <= minSpeed) continue;
    const share = Math.min(maxShare, (speed - minSpeed) * sharePerSpeed);
    const by = state.rammedTicks > 0 ? state.rammedBy : 0;
    const damage = state.maxHp * share;
    const lost = hurt(truck, by, damage, trucks, shieldShare, events);
    state.spikesTicks = ticks(cooldownSeconds);
    pushTrapHit("spikes", state.id, by, lost, pos, events);
    return;
  }
};

/**
 * The fire pits and the spike walls. The last truck that rammed the victim gets the damage and the KO.
 * AIDEV-NOTE: The traps have no collider. The pit is a distance check, and the spikes read the `wallHit` events of this
 * tick, so call this after `resolveHits`. `trucks` is in ascending `EntityId` order.
 */
export const updateTraps = (
  arena: Readonly<ArenaData>,
  trucks: readonly Truck[],
  before: Readonly<SimState>,
  shieldShare: number,
  events: SimEvent[]
): void => {
  if (!arena.pits && !arena.spikes && !arena.barrels) return;
  for (const { state } of trucks) {
    if (state.rammedTicks > 0) state.rammedTicks -= 1;
    if (state.spikesTicks > 0) state.spikesTicks -= 1;
  }
  // The loops below add events, and none of them is a `hit` or a `wallHit`.
  const count = events.length;
  for (let i = 0; i < count; i++) {
    const event = events[i];
    if (event.t !== "hit") continue;
    const victim = trucks[event.b - 1].state;
    victim.rammedBy = event.a;
    victim.rammedTicks = ticks(tuning.creditSeconds);
  }
  if (arena.spikes) {
    for (let i = 0; i < count; i++) {
      const event = events[i];
      if (event.t !== "wallHit") continue;
      const index = event.e - 1;
      hitSpikes(
        trucks[index],
        before.trucks[index],
        arena.spikes,
        event.pos,
        trucks,
        shieldShare,
        events
      );
    }
  }
  for (const truck of trucks) {
    if (truck.state.hp === 0) truck.state.pitTicks = 0;
    else updatePit(truck, arena, trucks, shieldShare, events);
  }
};
