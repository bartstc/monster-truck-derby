import { create } from "zustand";

export interface ResultRow {
  id: number;
  name: string;
  /** 1 is the winner. */
  place: number;
  kos: number;
  crushes: number;
  /** All the damage that the truck gave: the punches, the Venom Strike poison and the Ignite fire. */
  damage: number;
}

/** The game writes this one time, at the end of a match. */
interface ResultsStore {
  /** The name of the winner, or an empty text for a draw. */
  winner: string;
  playerWon: boolean;
  rows: ResultRow[];
}

export const useResultsStore = create<ResultsStore>(() => ({
  winner: "",
  playerWon: false,
  rows: [],
}));
