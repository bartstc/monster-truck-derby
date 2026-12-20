import { create } from "zustand";

/** The game writes this at 10 Hz or less. Primitives only. */
interface HudStore {
  hp: number;
  maxHp: number;
}

export const useHudStore = create<HudStore>(() => ({ hp: 1, maxHp: 1 }));
