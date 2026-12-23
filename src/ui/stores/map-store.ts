import { create } from "zustand";

/** The values of one truck in `trucks`: x, z, alive (0 or 1), watched (0 or 1). The player watches the own truck until it is a wreck. */
export const MAP_FIELDS = 4;
/** The values of one barrel in `barrels`: x, z, is still there (0 or 1). */
export const BARREL_FIELDS = 3;

/**
 * The game changes `trucks` and `barrels` in place at 10 Hz or less, and then increases `version`. Thus, a write allocates no new
 * array, and only the map renders again.
 */
interface MapStore {
  version: number;
  trucks: number[];
  barrels: number[];
}

export const useMapStore = create<MapStore>(() => ({
  version: 0,
  trucks: [],
  barrels: [],
}));
