import { create } from "zustand";

/** The touch controls write this, and the game reads it in each tick. No component subscribes to it. */
interface TouchStore {
  /** The place of the thumb on the steer control: -1 is the left end, 1 is the right end, 0 is no touch. */
  steerPlace: number;
  gas: boolean;
  brake: boolean;
  boost: boolean;
  /** A press. The game sets it back to false. */
  flip: boolean;
  power: boolean;
}

export const useTouchStore = create<TouchStore>(() => ({
  steerPlace: 0,
  gas: false,
  brake: false,
  boost: false,
  flip: false,
  power: false,
}));
