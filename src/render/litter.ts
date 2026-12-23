import { BoxGeometry, type BufferGeometry } from "three";

import { roundFloorHeight } from "@/lib/round-arena";
import { type ArenaData } from "@/sim/arena";
import { nextRandom } from "@/sim/rng";

import { type Ramps } from "./paint-map";
import { merge, paint } from "./prop-geometry";

/** Flat pieces on the floor. They have no collider. */
export interface LitterData {
  count: number;
  /** The longest side, in meters. */
  maxSize: number;
  colors: readonly { ramp: string; tone: number }[];
}

/** Keeps a piece above the floor. In meters. */
const LIFT = 0.03;
const SEED = 1;

/** The places are the same in each match. */
export const createLitter = (
  { halfSize, halfLength = halfSize, round }: ArenaData,
  { count, maxSize, colors }: LitterData,
  ramps: Ramps
): BufferGeometry => {
  const rng = { seed: SEED };
  const pieces: BufferGeometry[] = [];
  while (pieces.length < count) {
    const x = (nextRandom(rng) * 2 - 1) * (halfSize - 1);
    const z = (nextRandom(rng) * 2 - 1) * (halfLength - 1);
    const distance = Math.hypot(x, z);
    // The bank is steep, so a flat piece would stand out of it.
    if (round && distance > round.radius - round.bankWidth - 1) continue;
    const { ramp, tone } = colors[pieces.length % colors.length];
    const long = maxSize * (0.4 + nextRandom(rng) * 0.6);
    const wide = long * (0.3 + nextRandom(rng) * 0.6);
    const y = round ? roundFloorHeight(round, distance) : 0;
    pieces.push(
      paint(
        new BoxGeometry(wide, 0.04, long)
          .rotateY(nextRandom(rng) * Math.PI)
          .translate(x, y + LIFT, z),
        ramps[ramp][tone]
      )
    );
  }
  return merge(pieces);
};
