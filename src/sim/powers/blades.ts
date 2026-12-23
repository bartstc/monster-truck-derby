import { damageTruck } from "../combat/resolve-hits";
import { DT } from "../constants";
import { forwardOf } from "../math/vec";
import { type SimEvent, type Vec3 } from "../types";
import { type Truck, type TruckTuning } from "../vehicle/truck";

import { driveWarning, isActive } from "./warned-power";

const ticks = (seconds: number): number => Math.round(seconds / DT);

const forward: Vec3 = { x: 0, y: 0, z: 0 };
const otherForward: Vec3 = { x: 0, y: 0, z: 0 };

/** Writes the horizontal direction of the nose. A truck that stands on its nose has none, so it gets +Z. */
const headingOf = ({ state }: Truck, out: Vec3): void => {
  forwardOf(state.rot, out);
  const length = Math.sqrt(out.x * out.x + out.z * out.z);
  out.x = length > 0 ? out.x / length : 0;
  out.z = length > 0 ? out.z / length : 1;
};

/** From the center of the truck to the outer side of its tires. */
export const outerSideOf = ({
  wheelX,
  wheelWidth,
}: Pick<TruckTuning["body"], "wheelX" | "wheelWidth">): number =>
  wheelX + wheelWidth / 2;

/** From the center of the truck to the top of its shell. */
const topOf = ({ shell }: TruckTuning["body"]): number => {
  let top = 0;
  for (const point of shell) if (point[1] > top) top = point[1];
  return top;
};

/**
 * Blades: one box on each side of the truck cuts the trucks in it. The same truck gets a new cut after `repeatSeconds`, and
 * `maxCuts` cuts at most in one use.
 * AIDEV-NOTE: The box is only an overlap check in the horizontal plane, with a limit for the height. It has no collider, so
 * walls do not stop it. The reach starts at the tires, and the target also counts with its tires, because the tires touch
 * before the shells come near. A cut is not a hit: it starts no power, and the spikes of Nomad do not return it.
 */
export const driveBlades = (
  truck: Truck,
  trucks: readonly Truck[],
  /** `powerups.shieldDamageShare`. */
  shieldShare: number,
  events: SimEvent[]
): void => {
  const { state, tuning } = truck;
  const { blades, body } = tuning;
  if (!blades) return;
  driveWarning(truck, "blades", blades, events);
  if (!isActive(state, blades)) return;
  if (state.stunTicks > 0 || state.frozenTicks > 0) {
    state.powerTicks = 0;
    state.powerCooldownTicks = ticks(blades.cooldownSeconds);
    return;
  }
  const elapsed = ticks(blades.activeSeconds) - state.powerTicks;
  if (elapsed === 0) {
    state.bladeCuts.fill(0);
    state.bladeNext.fill(0);
  }

  headingOf(truck, forward);
  const fx = forward.x;
  const fz = forward.z;
  const halfReach = blades.reach / 2;
  const halfLength = blades.length / 2;
  const middle = outerSideOf(body) + halfReach;
  const height = topOf(body) + body.halfHeight;

  for (let i = 0; i < trucks.length; i++) {
    const other = trucks[i];
    if (other === truck || other.state.hp === 0) continue;
    if (state.bladeCuts[i] >= blades.maxCuts) continue;
    if (elapsed < state.bladeNext[i]) continue;
    const { pos } = other.state;
    if (Math.abs(pos.y - state.pos.y) > height) continue;

    headingOf(other, otherForward);
    const ox = otherForward.x;
    const oz = otherForward.z;
    const width = outerSideOf(other.tuning.body);
    const length = other.tuning.body.halfLength;
    // The left side of a truck is (fz, -fx). These are the cosine and the sine between the two trucks.
    const cos = Math.abs(fx * ox + fz * oz);
    const sin = Math.abs(fx * oz - fz * ox);

    for (let side = 1; side >= -1; side -= 2) {
      const x = state.pos.x + side * fz * middle;
      const z = state.pos.z - side * fx * middle;
      const dx = pos.x - x;
      const dz = pos.z - z;
      // Two boxes overlap when no side of a box separates them.
      const apart =
        Math.abs(dx * fz - dz * fx) > halfReach + width * cos + length * sin ||
        Math.abs(dx * fx + dz * fz) > halfLength + width * sin + length * cos ||
        Math.abs(dx * oz - dz * ox) >
          width + halfReach * cos + halfLength * sin ||
        Math.abs(dx * ox + dz * oz) >
          length + halfReach * sin + halfLength * cos;
      if (apart) continue;
      state.bladeCuts[i] += 1;
      state.bladeNext[i] = elapsed + ticks(blades.repeatSeconds);
      const before = other.state.hp;
      damageTruck(
        other,
        other.state.maxHp * blades.damageShare,
        shieldShare,
        events,
        truck
      );
      events.push({
        t: "powerHit",
        a: state.id,
        b: other.state.id,
        power: "blades",
        dmg: before - other.state.hp,
        pos: { x, y: state.pos.y, z },
      });
      break;
    }
  }
};
