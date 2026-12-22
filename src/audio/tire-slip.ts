import { type TruckState } from "@/sim/types";

/** The part of `src/data/truck-sounds.json` that finds a slide. */
export interface TireSlipTuning {
  /** In m/s. Below it, nothing slides. */
  minSpeed: number;
  /** In m/s. This speed along the side axis is a full slide. */
  slipSpeed: number;
  /** In m/s. A brake at this speed is a full `brakeShare`. */
  brakeSpeed: number;
  brakeShare: number;
  handbrakeShare: number;
}

const WHEEL_COUNT = 4;

/** The speed of the truck along its side axis, in m/s. */
export const sidewaysSpeed = (truck: Readonly<TruckState>): number => {
  const { vel, rot } = truck;
  const sideX = 1 - 2 * (rot.y * rot.y + rot.z * rot.z);
  const sideY = 2 * (rot.x * rot.y + rot.w * rot.z);
  const sideZ = 2 * (rot.x * rot.z - rot.w * rot.y);
  return Math.abs(vel.x * sideX + vel.y * sideY + vel.z * sideZ);
};

/** 0 is a grip, 1 is a full slide or a locked brake. The slide is sideways speed, from the speed and the rotation. */
export const tireSlip = (
  truck: Readonly<TruckState>,
  handbrake: boolean,
  tuning: TireSlipTuning
): number => {
  const { vel } = truck;
  const planar = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
  if (planar < tuning.minSpeed) return 0;
  let slip = Math.min(1, sidewaysSpeed(truck) / tuning.slipSpeed);
  if (truck.brakeLights) {
    slip = Math.max(
      slip,
      tuning.brakeShare * Math.min(1, planar / tuning.brakeSpeed)
    );
  }
  if (handbrake) slip = Math.max(slip, tuning.handbrakeShare);
  let contacts = 0;
  for (const wheel of truck.wheels) if (wheel.contact) contacts++;
  return (slip * contacts) / WHEEL_COUNT;
};
