import { DT } from "../constants";
import { forwardOf } from "../math/vec";
import { type SimEvent, type TruckState, type Vec3 } from "../types";
import { type Truck } from "../vehicle/truck";

/** A target whose nose points up or down more than this has no front. It is the horizontal part of the nose. */
const MIN_FLAT_NOSE = 0.5;

/** A scratch vector. */
const forward: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * True if the attacker is in the front cone of the target.
 * AIDEV-NOTE: The line between the centers on the floor counts, not the contact point or its normal. Those jump at the
 * corners of a truck. The roll of the target has no effect, so a truck on its side or roof keeps its front.
 */
export const isInFront = (
  attacker: Readonly<Vec3>,
  target: Readonly<TruckState>,
  frontDot: number
): boolean => {
  forwardOf(target.rot, forward);
  const nose = Math.sqrt(forward.x * forward.x + forward.z * forward.z);
  if (nose < MIN_FLAT_NOSE) return false;
  const dx = attacker.x - target.pos.x;
  const dz = attacker.z - target.pos.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  return dx * forward.x + dz * forward.z >= frontDot * nose * distance;
};

/**
 * Uses a loaded Sting for a punch of `dmg`. Returns the factor for the damage: 1 without a sting. The states `before`
 * are from before the physics step.
 */
export const releaseSting = (
  { state, tuning }: Truck,
  attackerBefore: Readonly<TruckState>,
  targetBefore: Readonly<TruckState>,
  dmg: number,
  pos: Readonly<Vec3>,
  events: SimEvent[]
): number => {
  const { sting } = tuning;
  if (!sting || state.hp === 0 || state.powerTicks === 0) return 1;
  if (dmg < sting.minDamage) return 1;
  // A front hit is a normal punch, but it also uses the power.
  state.powerTicks = 0;
  state.powerCooldownTicks = Math.round(sting.cooldownSeconds / DT);
  if (isInFront(attackerBefore.pos, targetBefore, sting.frontDot)) return 1;
  state.boostMeter = Math.min(1, state.boostMeter + sting.boostRefill);
  events.push({
    t: "power",
    e: state.id,
    power: "sting",
    pos: { ...pos },
    radius: 0,
  });
  return sting.damageFactor;
};
