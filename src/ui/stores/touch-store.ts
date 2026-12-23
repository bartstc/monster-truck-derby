import { create } from "zustand";

/** The touch controls write this, and the game reads it in each tick. No component subscribes to it. */
interface TouchStore {
  /** The touch controls are on the screen. */
  active: boolean;
  /** -1..1, without a dead zone. */
  steer: number;
  brake: boolean;
  handbrake: boolean;
  boost: boolean;
  /** A press. The game sets it back to false. */
  flip: boolean;
  power: boolean;
}

export const useTouchStore = create<TouchStore>(() => ({
  active: false,
  steer: 0,
  brake: false,
  handbrake: false,
  boost: false,
  flip: false,
  power: false,
}));
