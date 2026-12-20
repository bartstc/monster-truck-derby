import { DT } from "../constants";
import { type SimEvent } from "../types";
import { type Truck } from "../vehicle/truck";

import { type CombatTuning } from "./damage";
import { damageTruck } from "./resolve-hits";

/** A truck with low HP burns until its elimination. `trucks` is in ascending `EntityId` order. */
export const burnTrucks = (
  trucks: readonly Truck[],
  { hpShare, damagePerSecond }: CombatTuning["fire"],
  events: SimEvent[]
): void => {
  for (const truck of trucks) {
    const { hp, maxHp } = truck.state;
    if (hp > 0 && hp <= maxHp * hpShare) {
      damageTruck(truck, damagePerSecond * DT, events);
    }
  }
};
