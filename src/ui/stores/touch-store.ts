import { create } from "zustand";

/** The touch controls write this, and the game reads it in each tick. No component subscribes to it. */
interface TouchStore {
  left: boolean;
  right: boolean;
  gas: boolean;
  brake: boolean;
  boost: boolean;
  /** A press. The game sets it back to false. */
  flip: boolean;
  power: boolean;
}

export const useTouchStore = create<TouchStore>(() => ({
  left: false,
  right: false,
  gas: false,
  brake: false,
  boost: false,
  flip: false,
  power: false,
}));
