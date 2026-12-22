import { DT } from "../constants";
import { type Truck } from "../vehicle/truck";

/**
 * The share of a ram that goes through the armor of the truck: 1 without an active Brace.
 * AIDEV-NOTE: Only `ram` asks for it. A crush, a wall, the crusher and a fire go past the armor. They are the counters.
 */
export const braceShareOf = ({ state, tuning }: Truck): number => {
  const { brace } = tuning;
  if (!brace || state.hp === 0 || state.powerTicks === 0) return 1;
  // The telegraph is the time before the last `activeSeconds`.
  const active = state.powerTicks <= Math.round(brace.activeSeconds / DT);
  return active ? brace.damageShare : 1;
};
