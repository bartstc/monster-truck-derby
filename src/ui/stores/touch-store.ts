import { create } from "zustand";

/** The touch controls write this, and the game reads it in each tick. No component subscribes to it. */
interface TouchStore {
  /** -1..1, without a dead zone. */
  steer: number;
  gas: boolean;
  brake: boolean;
  handbrake: boolean;
  boost: boolean;
  /** A press. The game sets it back to false. */
  flip: boolean;
  power: boolean;
}

export const useTouchStore = create<TouchStore>(() => ({
  steer: 0,
  gas: false,
  brake: false,
  handbrake: false,
  boost: false,
  flip: false,
  power: false,
}));
