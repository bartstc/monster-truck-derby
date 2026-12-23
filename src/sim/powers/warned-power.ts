import { DT } from "../constants";
import { type PowerId, type SimEvent, type TruckState } from "../types";
import { type Truck, type WarnedPowerTuning } from "../vehicle/truck";

const ticks = (seconds: number): number => Math.round(seconds / DT);

/** True in the active time. The warning is the time before the last `activeSeconds`. */
export const isActive = (
  { hp, powerTicks }: Readonly<TruckState>,
  { activeSeconds }: Pick<WarnedPowerTuning, "activeSeconds">
): boolean => hp > 0 && powerTicks > 0 && powerTicks <= ticks(activeSeconds);

/**
 * The warning of Hidden Spikes, Plow, Wrecking Ball and Blades. It sends the event at the start of the active time. Run it in each tick after
 * `startPower`. A stun or a freeze in the warning stops the power. `updatePowers` counts the time.
 */
export const driveWarning = (
  { state }: Truck,
  power: PowerId,
  { activeSeconds, stopCooldownSeconds }: WarnedPowerTuning,
  events: SimEvent[]
): void => {
  const active = ticks(activeSeconds);
  if (state.hp === 0) state.powerTicks = 0;
  if (state.powerTicks <= active) {
    if (state.powerTicks < active) return;
    events.push({
      t: "power",
      e: state.id,
      power,
      pos: { ...state.pos },
      radius: 0,
    });
    return;
  }
  if (state.stunTicks === 0 && state.frozenTicks === 0) return;
  state.powerTicks = 0;
  state.powerCooldownTicks = ticks(stopCooldownSeconds);
};
