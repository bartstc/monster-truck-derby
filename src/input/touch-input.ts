import { type InputCommand } from "@/sim/types";

import { withDeadZone } from "./dead-zone";

export interface TouchState {
  /** -1..1, without a dead zone. */
  steer: number;
  gas: boolean;
  brake: boolean;
  handbrake: boolean;
  boost: boolean;
  flip: boolean;
  power: boolean;
}

/**
 * Adds the touch controls to `out`. Nitro and Drift also hold the gas, because one thumb cannot press two buttons. The
 * brake overrides all of them.
 */
export const addTouch = (
  out: InputCommand,
  touch: Readonly<TouchState>,
  steerDeadZone: number
): void => {
  if (touch.brake) out.throttle = -1;
  else if (touch.gas || touch.boost || touch.handbrake) out.throttle = 1;
  const steer = withDeadZone(touch.steer, steerDeadZone);
  if (Math.abs(steer) > Math.abs(out.steer)) out.steer = steer;
  out.boost ||= touch.boost;
  out.handbrake ||= touch.handbrake;
  out.flip ||= touch.flip;
  out.power ||= touch.power;
};
