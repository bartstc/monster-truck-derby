import { type TruckTuning } from "@/sim/vehicle/truck";

// AIDEV-NOTE: A new type needs only a file in `src/data/trucks/` and an entry in `match.json`. The file name is the id.
const FILES = import.meta.glob<TruckTuning>("/src/data/trucks/*.json", {
  eager: true,
  import: "default",
});

/** The tuning of each truck type, by the name of its file. A user of the map copies it before a change. */
export const TRUCK_TYPES: Readonly<Record<string, TruckTuning>> =
  Object.fromEntries(
    Object.entries(FILES).map(([path, tuning]) => [
      path.slice(path.lastIndexOf("/") + 1, -".json".length),
      tuning,
    ])
  );
