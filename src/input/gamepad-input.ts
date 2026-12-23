import { type InputCommand } from "@/sim/types";

import { withDeadZone } from "./dead-zone";

export interface GamepadTuning {
  /** The parts of the stick and trigger travel that do nothing. */
  stickDeadZone: number;
  triggerDeadZone: number;
  /** Button indexes of the standard mapping of the Gamepad API. */
  buttons: {
    boost: number;
    handbrake: number;
    power: number;
    flip: number;
    brake: number;
    throttle: number;
  };
  vibration: {
    /** A weaker effect does not play. */
    minStrength: number;
    minSeconds: number;
    maxSeconds: number;
    /** The strength of the small motor, as a part of the strength of the large motor. */
    weakShare: number;
  };
}

/** Not all browsers have an actuator. */
type Pad = Omit<Gamepad, "vibrationActuator"> &
  Partial<Pick<Gamepad, "vibrationActuator">>;

/** The first gamepad with the standard mapping. The browser shows a gamepad only after its first button press. */
export const findGamepad = (): Pad | null => {
  // An insecure page has no Gamepad API.
  if (!("getGamepads" in navigator)) return null;
  // AIDEV-NOTE: The browser allocates this list. The API has no other way to read a gamepad.
  for (const pad of navigator.getGamepads()) {
    if (pad?.connected && pad.mapping === "standard") return pad;
  }
  return null;
};

export const isPressed = (pad: Pad, button: number): boolean =>
  pad.buttons[button]?.pressed ?? false;

/** Adds the gamepad to an `InputCommand`, and plays the vibration. */
export class GamepadInput {
  private pad: Pad | null = null;
  private throttle = 0;
  private steer = 0;
  private boost = false;
  private handbrake = false;
  private flipPressed = false;
  private powerPressed = false;
  // True at the start, so that a button that is already down is not a press.
  private wasFlip = true;
  private wasPower = true;
  private used = false;
  private rumbleStrength = 0;
  private rumbleEndMs = 0;
  private readonly effect = {
    duration: 0,
    strongMagnitude: 0,
    weakMagnitude: 0,
  };

  constructor(private readonly tuning: GamepadTuning) {}

  /** The player drives with the gamepad, not with the keyboard. */
  get inUse(): boolean {
    return this.used;
  }

  /** Reads the device. Call it one time for each frame. A press stays until the next `addTo`. */
  poll(): void {
    const { buttons, stickDeadZone, triggerDeadZone } = this.tuning;
    const pad = findGamepad();
    this.pad = pad;
    if (!pad) {
      this.release();
      return;
    }
    this.steer = withDeadZone(pad.axes[0] ?? 0, stickDeadZone);
    this.throttle =
      withDeadZone(pad.buttons[buttons.throttle]?.value ?? 0, triggerDeadZone) -
      withDeadZone(pad.buttons[buttons.brake]?.value ?? 0, triggerDeadZone);
    this.boost = isPressed(pad, buttons.boost);
    this.handbrake = isPressed(pad, buttons.handbrake);
    const flip = isPressed(pad, buttons.flip);
    const power = isPressed(pad, buttons.power);
    if (flip && !this.wasFlip) this.flipPressed = true;
    if (power && !this.wasPower) this.powerPressed = true;
    this.wasFlip = flip;
    this.wasPower = power;
    if (
      this.steer ||
      this.throttle ||
      this.boost ||
      this.handbrake ||
      flip ||
      power
    ) {
      this.used = true;
    }
  }

  /** Call it one time for each tick, after the keyboard wrote `out`. The larger value of each axis wins. */
  addTo(out: InputCommand): void {
    if (out.steer !== 0 || out.throttle !== 0) this.used = false;
    if (Math.abs(this.steer) > Math.abs(out.steer)) out.steer = this.steer;
    if (Math.abs(this.throttle) > Math.abs(out.throttle)) {
      out.throttle = this.throttle;
    }
    out.boost ||= this.boost;
    out.handbrake ||= this.handbrake;
    out.flip ||= this.flipPressed;
    out.power ||= this.powerPressed;
    this.flipPressed = false;
    this.powerPressed = false;
  }

  /** Forgets all input. A button that is down must go up before it counts as a press again. */
  release(): void {
    this.throttle = 0;
    this.steer = 0;
    this.boost = false;
    this.handbrake = false;
    this.flipPressed = false;
    this.powerPressed = false;
    this.wasFlip = true;
    this.wasPower = true;
  }

  /** `strength` is 0..1. A weaker effect does not stop a stronger one. */
  rumble(strength: number, nowMs: number): void {
    const { minStrength, minSeconds, maxSeconds, weakShare } =
      this.tuning.vibration;
    const actuator = this.pad?.vibrationActuator;
    if (!this.used || !actuator || strength < minStrength) return;
    if (nowMs < this.rumbleEndMs && strength <= this.rumbleStrength) return;

    const { effect } = this;
    const magnitude = Math.min(1, strength);
    effect.strongMagnitude = magnitude;
    effect.weakMagnitude = magnitude * weakShare;
    effect.duration =
      (minSeconds + (maxSeconds - minSeconds) * magnitude) * 1000;
    this.rumbleStrength = magnitude;
    this.rumbleEndMs = nowMs + effect.duration;
    // A device without this effect rejects it. The game continues without vibration.
    actuator.playEffect("dual-rumble", effect).catch(() => undefined);
  }
}
