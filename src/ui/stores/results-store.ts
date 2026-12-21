import { create } from "zustand";

export interface ResultRow {
  id: number;
  name: string;
  /** 1 is the winner. */
  place: number;
  kos: number;
  crushes: number;
  /** The damage of the punches. */
  damage: number;
  /** The Venom Strike damage that the truck gave. */
  poison: number;
  /** The heal that the poison of the truck stopped. */
  healBlocked: number;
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
