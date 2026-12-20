import { create } from "zustand";

import matchData from "@/data/match.json";

export type Difficulty = "easy" | "normal" | "hard";

/** The choices of the menu for the next match. */
interface SetupStore {
  bots: number;
  /** The type of the player truck, a file name in `src/data/trucks/`. */
  truckType: string;
  difficulty: Difficulty;
  /** The HP of each truck at the start. */
  maxHp: number;
  setBots: (bots: number) => void;
  setTruckType: (truckType: string) => void;
  setDifficulty: (difficulty: Difficulty) => void;
  setMaxHp: (maxHp: number) => void;
}

export const useSetupStore = create<SetupStore>((set) => ({
  bots: matchData.defaultBots,
  truckType: matchData.trucks[0].type,
  difficulty: "normal",
  maxHp: matchData.defaultHp,
  setBots: (bots) => set({ bots }),
  setTruckType: (truckType) => set({ truckType }),
  setDifficulty: (difficulty) => set({ difficulty }),
  setMaxHp: (maxHp) => set({ maxHp }),
}));
