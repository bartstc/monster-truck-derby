import { type InputCommand } from "@/sim/types";

export interface TouchState {
  /** The place of the thumb: -1 is the left end of the control, 1 is the right end, 0 is no touch. */
  steerPlace: number;
  gas: boolean;
  brake: boolean;
  boost: boolean;
  flip: boolean;
  power: boolean;
}

/** The data in `src/data/touch.json`. */
export interface TouchTuning {
  /** The steer of a touch next to the middle. */
  steerMin: number;
  /** The place with the full steer, as a share of the way from the middle to the end. */
  steerFullAt: number;
}

const steerOf = (place: number, { steerMin, steerFullAt }: TouchTuning) =>
  Math.sign(place) *
  (steerMin + (1 - steerMin) * Math.min(1, Math.abs(place) / steerFullAt));

/**
 * Adds the touch controls to `out`. Nitro also holds the gas, because one thumb cannot press two buttons. The brake
 * overrides both.
 */
export const addTouch = (
  out: InputCommand,
  touch: Readonly<TouchState>,
  tuning: Readonly<TouchTuning>
): void => {
  if (touch.brake) out.throttle = -1;
  else if (touch.gas || touch.boost) out.throttle = 1;
  if (touch.steerPlace !== 0) out.steer = steerOf(touch.steerPlace, tuning);
  out.boost ||= touch.boost;
  out.flip ||= touch.flip;
  out.power ||= touch.power;
};
