import { type SimEvent } from "../types";
import { type Truck } from "../vehicle/truck";

import { inRange, push } from "./update-powers";
import { driveWarning, isActive } from "./warned-power";

/**
 * Hidden Spikes: when the spikes come out, they push the near trucks away, without damage. While they are out, they
 * change the damage of hits between trucks. Refer to `hurt` in `resolve-hits.ts`.
 */
export const driveSpikes = (
  truck: Truck,
  trucks: readonly Truck[],
  events: SimEvent[]
): void => {
  const { spikes } = truck.tuning;
  if (!spikes) return;
  const count = events.length;
  driveWarning(truck, "spikes", spikes, events);
  // `driveWarning` sends its event only in the tick in which the spikes come out.
  if (events.length === count) return;
  const event = events[count];
  if (event.t === "power") event.radius = spikes.pushRadius;
  const { x, z } = truck.state.pos;
  for (const other of trucks) {
    if (other === truck || other.state.hp === 0) continue;
    if (!inRange(other.state, x, z, spikes.pushRadius)) continue;
    push(other, x, z, spikes.pushSpeed, spikes.pushUpShare);
  }
};

export const hasSpikesOut = ({
  state,
  tuning,
}: Pick<Truck, "state" | "tuning">): boolean =>
  tuning.spikes !== undefined && isActive(state, tuning.spikes);
