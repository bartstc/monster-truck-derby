import { create } from "zustand";

/** The values of one truck in `trucks`: x, z, alive (0 or 1), player (0 or 1). */
export const MAP_FIELDS = 4;

/**
 * The game changes `trucks` in place at 10 Hz or less, and then increases `version`. Thus, a write allocates no new
 * array, and only the map renders again.
 */
interface MapStore {
  version: number;
  trucks: number[];
}

export const useMapStore = create<MapStore>(() => ({ version: 0, trucks: [] }));
