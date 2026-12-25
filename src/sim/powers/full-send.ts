import { DT } from "../constants";
import { forwardOf } from "../math/vec";
import {
  type PowerId,
  type SimEvent,
  type TruckState,
  type Vec3,
} from "../types";
import { type FullSendTuning, type Truck } from "../vehicle/truck";

const ticks = (seconds: number): number => Math.round(seconds / DT);

// Scratch objects. Each function fills them before it reads them.
const forward: Vec3 = { x: 0, y: 0, z: 0 };
const impulse: Vec3 = { x: 0, y: 0, z: 0 };

/** Full Send and Sting start only when enough wheels touch the ground. The contacts come from the previous tick. */
export const canCharge = (
  { wheels }: Readonly<TruckState>,
  { minGroundedWheels }: Pick<FullSendTuning, "minGroundedWheels">
): boolean => {
  let contacts = 0;
  for (const wheel of wheels) if (wheel.contact) contacts += 1;
  return contacts >= minGroundedWheels;
};

/** Keeps the direction of the nose, starts the cooldown and sends the event. */
export const launch = (
  state: TruckState,
  power: PowerId,
  { cooldownSeconds }: Pick<FullSendTuning, "cooldownSeconds">,
  events: SimEvent[]
): void => {
  forwardOf(state.rot, forward);
  const { x, z } = forward;
  const size = Math.sqrt(x * x + z * z);
  state.launchX = size > 0 ? x / size : 0;
  state.launchZ = size > 0 ? z / size : 0;
  state.powerCooldownTicks = ticks(cooldownSeconds);
  events.push({
    t: "power",
    e: state.id,
    power,
    pos: { ...state.pos },
    radius: 0,
  });
};

/** One step of the launch. It adds less speed near the limit, and nothing above it. */
export const push = (
  { body, state }: Truck,
  tuning: Pick<FullSendTuning, "speedLimit" | "addedSpeed" | "launchSeconds">
): void => {
  const { launchX, launchZ, vel } = state;
  const { speedLimit } = tuning;
  const along = vel.x * launchX + vel.z * launchZ;
  const rest =
    along * along + speedLimit * speedLimit - vel.x * vel.x - vel.z * vel.z;
  const toLimit = rest > 0 ? Math.sqrt(rest) - along : 0;
  const step = tuning.addedSpeed / ticks(tuning.launchSeconds);
  const speed = Math.max(0, Math.min(step, toLimit));
  impulse.x = launchX * speed * body.mass();
  impulse.y = 0;
  impulse.z = launchZ * speed * body.mass();
  body.applyImpulse(impulse, true);
};

/** Slows the truck down to its usual top speed, and then ends the launch. */
export const slowDown = (
  { body, state, tuning }: Truck,
  { overspeedDrag }: Pick<FullSendTuning, "overspeedDrag">
): void => {
  const { vel } = state;
  const speed = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
  const usualTop = state.boostActive
    ? tuning.boost.topSpeed
    : tuning.engine.topSpeed;
  const top = usualTop * (1 + state.speedShare);
  if (speed <= top) {
    state.launchX = 0;
    state.launchZ = 0;
    return;
  }
  const scale =
    (-Math.min(overspeedDrag * DT, speed - top) * body.mass()) / speed;
  impulse.x = vel.x * scale;
  impulse.y = 0;
  impulse.z = vel.z * scale;
  body.applyImpulse(impulse, true);
};

/**
 * Full Send: the charge, the launch and the overspeed after it. Run it in each tick before the assists.
 * AIDEV-NOTE: `powerTicks` holds the charge and then the launch. The cooldown starts at the launch, so both timers run
 * in the launch. A stun or a freeze stops the charge or the rest of the launch, but the truck keeps its speed.
 */
export const driveFullSend = (truck: Truck, events: SimEvent[]): void => {
  const { state, tuning } = truck;
  const { fullSend } = tuning;
  if (!fullSend) return;
  const launchTicks = ticks(fullSend.launchSeconds);
  const stopped =
    state.hp === 0 || state.stunTicks > 0 || state.frozenTicks > 0;
  if (state.powerTicks > 0 && stopped) {
    if (
      state.powerTicks >= launchTicks &&
      state.launchX === 0 &&
      state.launchZ === 0
    ) {
      state.powerCooldownTicks = ticks(fullSend.stopCooldownSeconds);
    }
    state.powerTicks = 0;
  }
  if (state.powerTicks > launchTicks) return;
  if (state.powerTicks === launchTicks)
    launch(state, "fullSend", fullSend, events);
  if (state.powerTicks > 0) push(truck, fullSend);
  else if (state.launchX !== 0 || state.launchZ !== 0) {
    slowDown(truck, fullSend);
  }
};
