import { type InputCommand } from "@/sim/types";

export interface TouchState {
  left: boolean;
  right: boolean;
  gas: boolean;
  brake: boolean;
  boost: boolean;
  flip: boolean;
  power: boolean;
}

/**
 * Adds the touch controls to `out`. Nitro also holds the gas, because one thumb cannot press two buttons. The brake
 * overrides both.
 */
export const addTouch = (
  out: InputCommand,
  touch: Readonly<TouchState>
): void => {
  if (touch.brake) out.throttle = -1;
  else if (touch.gas || touch.boost) out.throttle = 1;
  if (touch.left !== touch.right) out.steer = touch.left ? -1 : 1;
  out.boost ||= touch.boost;
  out.flip ||= touch.flip;
  out.power ||= touch.power;
};
