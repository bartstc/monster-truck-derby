import { create } from "zustand";

interface PauseStore {
  /** The match stands still, and the pause menu is open. */
  paused: boolean;
  setPaused: (paused: boolean) => void;
}

export const usePauseStore = create<PauseStore>((set) => ({
  paused: false,
  setPaused: (paused) => set({ paused }),
}));
