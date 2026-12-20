import { create } from "zustand";

import matchData from "@/data/match.json";

export type Difficulty = "easy" | "normal" | "hard";

/** The choices of the menu for the next match. */
interface SetupStore {
  bots: number;
  difficulty: Difficulty;
  /** The HP of each truck at the start. */
  maxHp: number;
  setBots: (bots: number) => void;
  setDifficulty: (difficulty: Difficulty) => void;
  setMaxHp: (maxHp: number) => void;
}

export const useSetupStore = create<SetupStore>((set) => ({
  bots: matchData.defaultBots,
  difficulty: "normal",
  maxHp: matchData.defaultHp,
  setBots: (bots) => set({ bots }),
  setDifficulty: (difficulty) => set({ difficulty }),
  setMaxHp: (maxHp) => set({ maxHp }),
}));
