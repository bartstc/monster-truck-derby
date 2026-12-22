import { DT } from "../constants";
import {
  copyQuat,
  copyVec,
  dot,
  forwardOf,
  leftOf,
  length,
  upOf,
} from "../math/vec";
import {
  type InputCommand,
  type Quat,
  type TruckState,
  type Vec3,
} from "../types";

import {
  isFrontWheel,
  type Truck,
  type TruckTuning,
  WHEEL_COUNT,
} from "./truck";

// Scratch objects. Each function fills them before it reads them.
const up: Vec3 = { x: 0, y: 0, z: 0 };
const left: Vec3 = { x: 0, y: 0, z: 0 };
const forward: Vec3 = { x: 0, y: 0, z: 0 };
const vector: Vec3 = { x: 0, y: 0, z: 0 };
const rotation: Quat = { x: 0, y: 0, z: 0, w: 1 };
const ZERO: Readonly<Vec3> = { x: 0, y: 0, z: 0 };

const ticks = (seconds: number): number => Math.round(seconds / DT);

const setScaled = (out: Vec3, v: Readonly<Vec3>, scale: number): Vec3 => {
  out.x = v.x * scale;
  out.y = v.y * scale;
  out.z = v.z * scale;
  return out;
};

const updateBoost = (
  { body, state }: Truck,
  held: boolean,
  tuning: TruckTuning["boost"]
): void => {
  if (state.boostRestartTicks > 0) state.boostRestartTicks -= 1;
  if (!held) state.boostReady = true;

  if (state.boostActive) {
    state.boostActive = held && state.boostMeter > 0;
  } else if (held && state.boostReady && state.boostMeter > 0) {
    state.boostActive = true;
    state.boostReady = false;
    // The limit of Full Send stays, so the boost gives no start impulse in the launch.
    const launched = state.launchX !== 0 || state.launchZ !== 0;
    if (state.boostRestartTicks === 0 && !launched) {
      state.boostRestartTicks = ticks(tuning.restartSeconds);
      forwardOf(state.rot, forward);
      const impulse = body.mass() * tuning.startSpeedIncrease;
      body.applyImpulse(setScaled(vector, forward, impulse), true);
    }
  }

  state.boostMeter = state.boostActive
    ? Math.max(0, state.boostMeter - DT / tuning.durationSeconds)
    : Math.min(1, state.boostMeter + DT / tuning.fillSeconds);
};

/**
 * Guides the nose to an angle that goes back to 0 during the restart time of the boost.
 * AIDEV-NOTE: One impulse is not safe. The engine force lifts the nose too, and a little more impulse turns the truck over.
 */
const liftNose = (
  { body, state }: Truck,
  tuning: TruckTuning["boost"]
): void => {
  if (!state.boostActive || state.boostRestartTicks === 0) return;
  forwardOf(state.rot, forward);
  leftOf(state.rot, left);
  const share = state.boostRestartTicks / ticks(tuning.restartSeconds);
  const { angVel } = state;
  // A positive rotation around `left` lowers the nose.
  const noseRate = -(angVel.x * left.x + angVel.y * left.y + angVel.z * left.z);
  const torque =
    (tuning.noseLiftSine * share - forward.y) * tuning.noseLiftTorqueNm -
    noseRate * tuning.noseLiftDampingNms;
  body.applyTorqueImpulse(setScaled(vector, left, -torque * DT), true);
};

/** Replaces the grip of the front tires while the boost holds them in the air. Without it, the truck goes straight on. */
const steerWithNoseUp = (
  { body, state }: Truck,
  steer: number,
  { boost, body: size, steering }: TruckTuning
): void => {
  let inAir = 0;
  for (let i = 0; i < WHEEL_COUNT; i++) {
    if (isFrontWheel(i) && !state.wheels[i].contact) inAir += 1;
  }
  if (!state.boostActive || state.speed <= 0 || inAir === 0) {
    // The tires have grip again. A force that stays would push the truck at the landing.
    state.airSteer = 0;
    return;
  }
  const maxChange = boost.airSteerRatePerSecond * DT;
  const change = steer - state.airSteer;
  state.airSteer += Math.max(-maxChange, Math.min(maxChange, change));
  const share = Math.min(1, state.speed / steering.fastSpeed);
  const impulse = -state.airSteer * boost.airWheelSteerN * inAir * share * DT;
  // At a right angle to the movement, so the force turns the truck but adds no speed.
  const { vel } = state;
  const scale = impulse / length(vel);
  vector.x = vel.z * scale;
  vector.y = 0;
  vector.z = -vel.x * scale;
  body.applyImpulse(vector, true);
  upOf(state.rot, up);
  // The force acts at the front axle, so it also turns the truck.
  body.applyTorqueImpulse(setScaled(vector, up, impulse * size.wheelZ), true);
};

/**
 * Guides the slide angle to a target that follows the steer, so that the truck drifts and does not spin.
 * AIDEV-NOTE: The tires alone give almost no slide or a full spin. A spin puts the tires sideways and stops the truck.
 */
const guideDrift = (
  { body, state }: Truck,
  { steer, throttle }: Readonly<InputCommand>,
  tuning: TruckTuning["drift"],
  contacts: number
): void => {
  const total = length(state.vel);
  const share = Math.min(1, total / tuning.minSpeed - 1);
  const before = state.slideSine;
  state.slideSine = 0;
  if (share <= 0 || state.speed <= 0) return;
  leftOf(state.rot, left);
  upOf(state.rot, up);
  const { vel, angVel } = state;
  // Positive when the nose points to the right of the movement.
  const slide = dot(vel, left) / total;
  state.slideSine = slide;
  if (contacts < 2) return;
  // The brake lights show the previous tick.
  const turnSine = state.boostActive ? tuning.boostSine : tuning.turnSine;
  const target = steer * (state.brakeLights ? tuning.brakeSine : turnSine);
  const error = target - slide;
  // A positive rotation around `up` turns to the left.
  const rightRate = -dot(angVel, up);
  const tooFar = error * slide < 0 && rightRate * slide > 0;
  // With boost, the damping is continuous. A damping that starts suddenly stops the turn for a moment.
  const dampedRate = state.boostActive
    ? (slide - before) / DT
    : tooFar
      ? rightRate
      : 0;
  const torque = error * tuning.torqueNm - dampedRate * tuning.dampingNms;
  body.applyTorqueImpulse(setScaled(vector, up, -torque * share * DT), true);

  // The side force of the tires turns the movement, but in a slide it also pushes to the rear.
  // A slide against the steer gives nothing back, because a slalom would then add speed.
  if (throttle <= 0 || state.brakeLights || steer * slide <= 0) return;
  // The limit of the slide stops a large drift with boost from adding speed.
  const limited = Math.min(Math.abs(slide), tuning.turnSine) * Math.sign(slide);
  const keep =
    Math.max(0, rightRate * limited) * tuning.speedKeep * throttle * share;
  body.applyImpulse(setScaled(vector, vel, keep * body.mass() * DT), true);
};

/** Writes the upright rotation with the same heading to `out`. */
const uprightRotation = (rot: Readonly<Quat>, out: Quat): void => {
  forwardOf(rot, forward);
  let { x, z } = forward;
  let size = Math.sqrt(x * x + z * z);
  if (size < 0.1) {
    // The nose points up or down. Then the roof or the floor shows the heading.
    upOf(rot, up);
    const sign = forward.y > 0 ? -1 : 1;
    x = up.x * sign;
    z = up.z * sign;
    size = Math.sqrt(x * x + z * z);
  }
  // Half-angle formulas: x / size is the sine of the yaw, and z / size is its cosine.
  const cos = z / size;
  out.x = 0;
  out.y = Math.sqrt(Math.max(0, (1 - cos) / 2)) * (x < 0 ? -1 : 1);
  out.z = 0;
  out.w = Math.sqrt(Math.max(0, (1 + cos) / 2));
};

const startRighting = (
  state: TruckState,
  tuning: TruckTuning["selfRight"]
): void => {
  state.selfRightPhase = "righting";
  state.selfRightTicks = 0;
  state.flipCooldownTicks = ticks(tuning.cooldownSeconds);
  copyVec(state.pos, state.rightingFromPos);
  copyQuat(state.rot, state.rightingFromRot);
  uprightRotation(state.rot, state.rightingToRot);
};

/** Moves the body directly, because an impulse is not reliable next to a wall. */
const moveRighting = (
  { body, state }: Truck,
  tuning: TruckTuning["selfRight"]
): void => {
  state.selfRightTicks += 1;
  const share = Math.min(
    1,
    state.selfRightTicks / ticks(tuning.durationSeconds)
  );
  const from = state.rightingFromRot;
  const to = state.rightingToRot;
  const cos = from.x * to.x + from.y * to.y + from.z * to.z + from.w * to.w;
  const a = 1 - share;
  const b = cos < 0 ? -share : share;
  rotation.x = from.x * a + to.x * b;
  rotation.y = from.y * a + to.y * b;
  rotation.z = from.z * a + to.z * b;
  rotation.w = from.w * a + to.w * b;
  const scale =
    1 /
    Math.sqrt(
      rotation.x * rotation.x +
        rotation.y * rotation.y +
        rotation.z * rotation.z +
        rotation.w * rotation.w
    );
  rotation.x *= scale;
  rotation.y *= scale;
  rotation.z *= scale;
  rotation.w *= scale;

  copyVec(state.rightingFromPos, vector);
  vector.y += tuning.liftHeight * share;
  body.setTranslation(vector, true);
  body.setRotation(rotation, true);
  body.setLinvel(ZERO, true);
  body.setAngvel(ZERO, true);

  if (share === 1) {
    state.selfRightPhase = "idle";
    state.selfRightTicks = 0;
  }
};

const updateSelfRight = (
  truck: Truck,
  flip: boolean,
  tuning: TruckTuning["selfRight"]
): void => {
  const { state } = truck;
  if (state.flipCooldownTicks > 0) state.flipCooldownTicks -= 1;

  if (state.selfRightPhase !== "righting") {
    upOf(state.rot, up);
    const lies = up.y < tuning.maxUpDot && length(state.vel) < tuning.maxSpeed;
    state.selfRightPhase = lies ? "lying" : "idle";
    state.selfRightTicks = lies ? state.selfRightTicks + 1 : 0;

    const waited = state.selfRightTicks >= ticks(tuning.waitSeconds);
    if (waited || (flip && state.flipCooldownTicks === 0)) {
      startRighting(state, tuning);
    }
  }

  if (state.selfRightPhase === "righting") moveRighting(truck, tuning);
};

const controlInAir = (
  { body, state }: Truck,
  command: Readonly<InputCommand>,
  tuning: TruckTuning["assists"]
): void => {
  leftOf(state.rot, left);
  upOf(state.rot, up);
  // Forward throttle lifts the nose, so a jump with a held throttle does not land on the nose.
  const pitch = -command.throttle * tuning.airPitchTorqueNm * DT;
  const yaw = -command.steer * tuning.airYawTorqueNm * DT;
  const upright = tuning.airUprightTorqueNm * DT;
  // `up × worldUp` is the axis that turns the truck toward upright.
  vector.x = left.x * pitch + up.x * yaw - up.z * upright;
  vector.y = left.y * pitch + up.y * yaw;
  vector.z = left.z * pitch + up.z * yaw + up.x * upright;
  body.applyTorqueImpulse(vector, true);
};

/** Boost, self-right, and then air control or downforce. The contacts come from the previous tick. */
export const applyAssists = (
  truck: Truck,
  command: Readonly<InputCommand>,
  tuning: TruckTuning
): void => {
  const { body, state } = truck;
  const righting = state.selfRightPhase === "righting";
  // The boost pushes forward, so it does not work in reverse.
  const reverse =
    command.throttle < 0 || state.speed < -tuning.brakes.standSpeed;
  updateBoost(truck, command.boost && !righting && !reverse, tuning.boost);
  updateSelfRight(truck, command.flip, tuning.selfRight);
  if (righting || state.selfRightPhase === "righting") return;

  let contacts = 0;
  for (const wheel of state.wheels) if (wheel.contact) contacts += 1;

  if (contacts > 0) {
    liftNose(truck, tuning.boost);
    steerWithNoseUp(truck, command.steer, tuning);
  }
  guideDrift(truck, command, tuning.drift, contacts);

  if (contacts === 0) {
    controlInAir(truck, command, tuning.assists);
  } else if (contacts === state.wheels.length) {
    upOf(state.rot, up);
    const force = tuning.assists.downforce * state.speed * state.speed;
    body.applyImpulse(setScaled(vector, up, -force * DT), true);
  }
};
