import { type TruckState, type Vec3 } from "../types";
import { type Truck } from "../vehicle/truck";

export const inRange = (
  a: Readonly<TruckState>,
  x: number,
  z: number,
  radius: number
): boolean => {
  const dx = a.pos.x - x;
  const dz = a.pos.z - z;
  return dx * dx + dz * dz <= radius * radius;
};

/** The scratch vector of a push. */
const impulse: Vec3 = { x: 0, y: 0, z: 0 };

/** Gives `truck` the speed `speed` away from the point (x, z), and a little up. */
export const push = (
  { state, body }: Truck,
  x: number,
  z: number,
  speed: number,
  upShare: number
): void => {
  const dx = state.pos.x - x;
  const dz = state.pos.z - z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  if (distance === 0) return;
  const scale = (speed * body.mass()) / distance;
  impulse.x = dx * scale;
  impulse.y = speed * upShare * body.mass();
  impulse.z = dz * scale;
  body.applyImpulse(impulse, true);
};
