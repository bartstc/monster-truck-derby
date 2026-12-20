import { DT } from "../constants";
import { type SimEvent } from "../types";
import { type Truck } from "../vehicle/truck";

import { type CombatTuning } from "./damage";
import { damageTruck } from "./resolve-hits";

/** A truck with low HP burns. With `damagePerSecond` above 0, it burns until its elimination. `trucks` is in ascending `EntityId` order. */
export const burnTrucks = (
  trucks: readonly Truck[],
  { fire, powerups }: CombatTuning,
  events: SimEvent[]
): void => {
  for (const truck of trucks) {
    const { hp, maxHp } = truck.state;
    if (hp > 0 && hp <= maxHp * fire.hpShare) {
      const damage = fire.damagePerSecond * DT;
      damageTruck(truck, damage, powerups.shieldDamageShare, events);
    }
  }
};
