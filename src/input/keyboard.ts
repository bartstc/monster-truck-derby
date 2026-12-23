import { type InputCommand } from "@/sim/types";

/** Values of `KeyboardEvent.code` for each action. */
export interface KeyBindings {
  forward: string[];
  backward: string[];
  left: string[];
  right: string[];
  handbrake: string[];
  boost: string[];
  flip: string[];
  power: string[];
}

// AIDEV-NOTE: lil-gui stops the key events when its panel has the focus, so listen in the capture phase.
// Use the object form, because `removeEventListener` in Node ignores the boolean form.
const CAPTURE = { capture: true };

/** Changes the held keys into an `InputCommand`. */
export class Keyboard {
  private readonly held = new Set<string>();
  private readonly bound: ReadonlySet<string>;
  private flipPressed = false;
  private powerPressed = false;
  private enabled = true;

  constructor(
    private readonly target: EventTarget,
    private readonly bindings: KeyBindings
  ) {
    this.bound = new Set(Object.values(bindings).flat() as string[]);
    target.addEventListener("keydown", this.onKeyDown, CAPTURE);
    target.addEventListener("keyup", this.onKeyUp, CAPTURE);
    target.addEventListener("blur", this.releaseAll);
  }

  /** Writes the keys to `out`. Call it one time for each tick. */
  read(out: InputCommand): void {
    const { bindings } = this;
    // -1, 0 and 1 are exact int8 steps, so the command needs no more quantization.
    out.throttle = this.axis(bindings.forward, bindings.backward);
    out.steer = this.axis(bindings.right, bindings.left);
    out.handbrake = this.isHeld(bindings.handbrake);
    out.boost = this.isHeld(bindings.boost);
    out.flip = this.flipPressed;
    this.flipPressed = false;
    out.power = this.powerPressed;
    this.powerPressed = false;
  }

  /** While it is disabled (the pause menu), the keys have their normal effect in the browser. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.releaseAll();
  }

  dispose(): void {
    this.target.removeEventListener("keydown", this.onKeyDown, CAPTURE);
    this.target.removeEventListener("keyup", this.onKeyUp, CAPTURE);
    this.target.removeEventListener("blur", this.releaseAll);
  }

  private axis(positive: string[], negative: string[]): number {
    return Number(this.isHeld(positive)) - Number(this.isHeld(negative));
  }

  private isHeld(codes: string[]): boolean {
    for (const code of codes) if (this.held.has(code)) return true;
    return false;
  }

  private readonly onKeyDown = (event: Event): void => {
    const { code, repeat, ctrlKey, metaKey } = event as KeyboardEvent;
    // Keep the shortcuts of the browser, for example Ctrl+R.
    if (!this.enabled || !this.bound.has(code) || ctrlKey || metaKey) return;

    event.preventDefault();
    this.held.add(code);
    if (!repeat && this.bindings.flip.includes(code)) this.flipPressed = true;
    if (!repeat && this.bindings.power.includes(code)) this.powerPressed = true;
  };

  private readonly onKeyUp = (event: Event): void => {
    const { code } = event as KeyboardEvent;
    if (!this.held.delete(code)) return;
    // Space must not click a button that has the focus.
    event.preventDefault();
  };

  private readonly releaseAll = (): void => {
    this.held.clear();
    this.flipPressed = false;
    this.powerPressed = false;
  };
}
