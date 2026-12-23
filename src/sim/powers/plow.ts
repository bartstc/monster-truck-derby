import { DT } from "../constants";
import { type SimEvent } from "../types";
import { type PlowTuning, setMassFactor, type Truck } from "../vehicle/truck";

import { driveWarning, isActive } from "./warned-power";

/** The values of Plow in its active time, or `undefined`. */
export const activePlow = ({
  state,
  tuning,
}: Pick<Truck, "state" | "tuning">): PlowTuning | undefined =>
  tuning.plow && isActive(state, tuning.plow) ? tuning.plow : undefined;

/** The mass for the damage rule. It is always the mass in the physics. */
export const massOf = (truck: Truck): number =>
  truck.tuning.body.massKg * (activePlow(truck)?.massFactor ?? 1);

/**
 * Plow: a stun or a freeze ends it, and the mass follows the active time. Run it before the assists.
 * AIDEV-NOTE: The suspension of Rapier scales with the mass of the chassis, so the truck does not sink. The comparison
 * reads the mass from the physics, so a restored match needs no extra state.
 */
export const drivePlow = (truck: Truck, events: SimEvent[]): void => {
  const { state, tuning, body } = truck;
  const { plow } = tuning;
  if (!plow) return;
  driveWarning(truck, "plow", plow, events);
  if (activePlow(truck) && (state.stunTicks > 0 || state.frozenTicks > 0)) {
    state.powerTicks = 0;
    state.powerCooldownTicks = Math.round(plow.cooldownSeconds / DT);
  }
  const factor = activePlow(truck)?.massFactor ?? 1;
  const middle = (tuning.body.massKg * (1 + plow.massFactor)) / 2;
  if (factor > 1 !== body.mass() > middle) setMassFactor(truck, factor);
};
