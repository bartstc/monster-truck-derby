import obstacles from "@/data/obstacles.json";
import { crusherPeriod } from "@/lib/crusher";

import { type CrusherData } from "../arena";
import { damageTruck } from "../combat/resolve-hits";
import { DT } from "../constants";
import { type SimEvent, type Vec3 } from "../types";
import { type Truck } from "../vehicle/truck";

import { crushMovable, type Movable } from "./movables";

const impulse: Vec3 = { x: 0, y: 0, z: 0 };

const isUnder = (
  { x, z, halfWidth, halfLength }: Readonly<CrusherData>,
  pos: Readonly<Vec3>
): boolean =>
  Math.abs(pos.x - x) < halfWidth &&
  Math.abs(pos.z - z) < halfLength &&
  pos.y < obstacles.crusher.maxTruckHeight;

/**
 * Once in each period, the plate hits all trucks and cars below it.
 * AIDEV-NOTE: The plate has no collider, because a plate that pushes a truck into the floor makes the physics explode.
 */
export const updateCrusher = (
  tick: number,
  crusher: Readonly<CrusherData>,
  trucks: readonly Truck[],
  movables: readonly Movable[],
  shieldShare: number,
  events: SimEvent[]
): void => {
  const tuning = obstacles.crusher;
  const period = Math.round(crusherPeriod(tuning) / DT);
  const down = Math.round((tuning.openSeconds + tuning.fallSeconds) / DT);
  if (tick % period !== down) return;

  for (const truck of trucks) {
    const { state, body } = truck;
    if (!isUnder(crusher, state.pos)) continue;
    impulse.y = -tuning.downSpeed * body.mass();
    body.applyImpulse(impulse, true);
    if (state.hp === 0) continue;
    events.push({
      t: "wallHit",
      e: state.id,
      dmg: tuning.damage,
      impulse: -impulse.y,
      pos: { ...state.pos },
    });
    damageTruck(truck, tuning.damage, shieldShare, events);
  }
  for (const movable of movables) {
    if (isUnder(crusher, movable.state.pos)) crushMovable(movable);
  }
};
