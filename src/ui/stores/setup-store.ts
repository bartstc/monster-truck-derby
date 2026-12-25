import { create } from "zustand";
import { persist } from "zustand/middleware";

import matchData from "@/data/match.json";

export type Difficulty = "easy" | "normal" | "hard";

/** The choices of the menu for the next match. */
interface SetupStore {
  bots: number;
  /** The type of the player truck, a file name in `src/data/trucks/`. */
  truckType: string;
  difficulty: Difficulty;
  /** The arena of the next match, an `id` in `arenas` of `match.json`. */
  arenaId: string;
  /** The HP of each truck at the start. */
  maxHp: number;
  setBots: (bots: number) => void;
  setTruckType: (truckType: string) => void;
  setDifficulty: (difficulty: Difficulty) => void;
  setArenaId: (arenaId: string) => void;
  setMaxHp: (maxHp: number) => void;
}

const { trucks } = matchData;

/** The truck of the last visit, or `fallback` when there is none or when the game does not have it now. */
export const savedTruck = (saved: unknown, fallback: string): string => {
  if (typeof saved !== "object" || saved === null) return fallback;
  if (!("truckType" in saved)) return fallback;
  const { truckType } = saved;
  return trucks.find((t) => t.type === truckType)?.type ?? fallback;
};

/** The first visit starts with a random truck. After that, the browser keeps the truck of the player. */
export const useSetupStore = create<SetupStore>()(
  persist(
    (set) => ({
      bots: matchData.defaultBots,
      truckType: trucks[Math.floor(Math.random() * trucks.length)].type,
      difficulty: "normal",
      arenaId: matchData.arenas[0].id,
      maxHp: matchData.defaultHp,
      setBots: (bots) => set({ bots }),
      setTruckType: (truckType) => set({ truckType }),
      setDifficulty: (difficulty) => set({ difficulty }),
      setArenaId: (arenaId) => set({ arenaId }),
      setMaxHp: (maxHp) => set({ maxHp }),
    }),
    {
      name: "monster-truck-derby-setup",
      partialize: ({ truckType }) => ({ truckType }),
      merge: (saved, current) => ({
        ...current,
        truckType: savedTruck(saved, current.truckType),
      }),
    }
  )
);
