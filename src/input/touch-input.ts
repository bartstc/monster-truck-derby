import { type InputCommand } from "@/sim/types";

import { withDeadZone } from "./dead-zone";

export interface TouchState {
  /** The touch controls are on the screen. */
  active: boolean;
  /** -1..1, without a dead zone. */
  steer: number;
  brake: boolean;
  handbrake: boolean;
  boost: boolean;
  flip: boolean;
  power: boolean;
}

/** Adds the touch controls to `out`. The throttle is always on, and the brake or a different input overrides it. */
export const addTouch = (
  out: InputCommand,
  touch: Readonly<TouchState>,
  steerDeadZone: number
): void => {
  if (!touch.active) return;
  if (touch.brake) out.throttle = -1;
  else if (out.throttle === 0) out.throttle = 1;
  const steer = withDeadZone(touch.steer, steerDeadZone);
  if (Math.abs(steer) > Math.abs(out.steer)) out.steer = steer;
  out.boost ||= touch.boost;
  out.handbrake ||= touch.handbrake;
  out.flip ||= touch.flip;
  out.power ||= touch.power;
};
