import { type EntityId, type SimState } from "../types";

/** Last Truck Standing. The id of the only truck with HP, 0 while more trucks drive, and -1 when no truck has HP. */
export const winnerOf = (state: Readonly<SimState>): EntityId => {
  let winner = -1;
  for (const truck of state.trucks) {
    if (truck.hp <= 0) continue;
    if (winner !== -1) return 0;
    winner = truck.id;
  }
  return winner;
};
