import { DT } from "../constants";
import { type SimEvent } from "../types";
import { type StingTuning, type Truck } from "../vehicle/truck";

import { launch, push, slowDown } from "./full-send";

const ticks = (seconds: number): number => Math.round(seconds / DT);

/** `powerTicks` above this value is the dash. The rest is only the time of the damage bonus. */
const dashEnd = ({ bonusSeconds, launchSeconds }: StingTuning): number =>
  ticks(bonusSeconds) - ticks(launchSeconds);

/** Ends the dash. The damage bonus and the overspeed continue. */
export const stopDash = ({ state, tuning }: Truck): void => {
  const { sting } = tuning;
  if (sting) state.powerTicks = Math.min(state.powerTicks, dashEnd(sting));
};

/**
 * Sting: the dash and the overspeed after it. Run it in each tick after `startPower` and before the assists.
 * AIDEV-NOTE: `powerTicks` holds the time of the bonus, and the dash is its first part. The cooldown starts at the
 * press, so both timers run together. A hit, a wall, a stun or a freeze stops the dash, so it never presses the truck
 * into an obstacle.
 */
export const driveSting = (truck: Truck, events: SimEvent[]): void => {
  const { state, tuning } = truck;
  const { sting } = tuning;
  if (!sting) return;
  if (state.powerTicks === ticks(sting.bonusSeconds)) {
    launch(state, "sting", sting, events);
  }
  if (state.hp === 0) state.powerTicks = 0;
  if (state.stunTicks > 0 || state.frozenTicks > 0) stopDash(truck);
  if (state.powerTicks > dashEnd(sting)) push(truck, sting);
  else if (state.launchX !== 0 || state.launchZ !== 0) slowDown(truck, sting);
};

/** Uses the bonus for a punch of `dmg`. Returns the factor for the damage: 1 without the bonus. */
export const spendSting = (
  { state, tuning }: Pick<Truck, "state" | "tuning">,
  dmg: number
): number => {
  const { sting } = tuning;
  if (!sting || state.hp === 0 || state.powerTicks === 0) return 1;
  if (dmg < sting.minDamage) return 1;
  state.powerTicks = 0;
  return sting.damageFactor;
};
