import { create } from "zustand";

export type SetupPage =
  "truck" | "arena" | "weather" | "bots" | "difficulty" | "hp" | "sound";

interface GarageStore {
  /** The page had its first input. The title screen shows only before it. */
  entered: boolean;
  /** The player controls the truck of the garage. */
  testing: boolean;
  /** The open page of the setup, or `null` for the list of the pages. */
  page: SetupPage | null;
  enter: () => void;
  setTesting: (testing: boolean) => void;
  setPage: (page: SetupPage | null) => void;
}

export const useGarageStore = create<GarageStore>((set) => ({
  entered: false,
  testing: false,
  page: null,
  enter: () => set({ entered: true }),
  setTesting: (testing) => set({ testing }),
  setPage: (page) => set({ page }),
}));
