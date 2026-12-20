import { type SimEvent, type SimState, type TruckState } from "../types";

import { type CombatTuning } from "./damage";

const touches = ({ wheels }: Readonly<TruckState>): boolean => {
  for (const wheel of wheels) if (wheel.contact) return true;
  return false;
};

/** A `landed` event when a truck in the air touches the ground. `before` is the state before the step. */
export const detectLandings = (
  before: Readonly<SimState>,
  after: Readonly<SimState>,
  { minFallSpeed }: CombatTuning["landing"],
  events: SimEvent[]
): void => {
  for (let i = 0; i < after.trucks.length; i++) {
    const prev = before.trucks[i];
    const fallSpeed = -prev.vel.y;
    if (fallSpeed < minFallSpeed || touches(prev)) continue;
    if (!touches(after.trucks[i])) continue;
    events.push({ t: "landed", e: prev.id, fallSpeed });
  }
};
