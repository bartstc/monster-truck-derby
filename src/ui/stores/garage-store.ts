import { create } from "zustand";

export type SetupPage =
  "truck" | "arena" | "bots" | "difficulty" | "hp" | "sound";

interface GarageStore {
  /** The player controls the truck of the garage. */
  testing: boolean;
  /** The open page of the setup, or `null` for the list of the pages. */
  page: SetupPage | null;
  setTesting: (testing: boolean) => void;
  setPage: (page: SetupPage | null) => void;
}

export const useGarageStore = create<GarageStore>((set) => ({
  testing: false,
  page: null,
  setTesting: (testing) => set({ testing }),
  setPage: (page) => set({ page }),
}));
