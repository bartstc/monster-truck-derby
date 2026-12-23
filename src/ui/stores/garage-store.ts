import { create } from "zustand";

interface GarageStore {
  /** The player controls the truck of the garage with the keys. */
  testing: boolean;
  setTesting: (testing: boolean) => void;
}

export const useGarageStore = create<GarageStore>((set) => ({
  testing: false,
  setTesting: (testing) => set({ testing }),
}));
