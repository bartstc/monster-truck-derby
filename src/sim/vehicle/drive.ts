import { DT } from "../constants";
import { activePlow } from "../powers/plow";
import { type InputCommand } from "../types";

import {
  isFrontWheel,
  type PlowTuning,
  type Truck,
  type TruckTuning,
  WHEEL_COUNT,
} from "./truck";

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const nextSteer = (
  current: number,
  steer: number,
  speed: number,
  tuning: TruckTuning["steering"]
): number => {
  const reduction =
    Math.abs(speed) > tuning.fastSpeed ? 1 - tuning.fastReduction : 1;
  // A positive command is right, but a positive wheel angle is left.
  const target = -steer * tuning.maxSteerRad * reduction;
  const maxChange = tuning.rateRadPerSecond * DT;
  return current + clamp(target - current, -maxChange, maxChange);
};

/** The engine force of one rear wheel. Rapier has no limit of the speed, so the force fades. */
const engineForce = (
  throttle: number,
  speed: number,
  boost: boolean,
  slowShare: number,
  speedShare: number,
  tuning: TruckTuning,
  plow: PlowTuning | undefined
): number => {
  const { engine } = tuning;
  const slow = 1 - slowShare;
  const usualTop = boost ? tuning.boost.topSpeed : engine.topSpeed;
  // The force increases with the top speed. Without this, the drag stops the truck below the new top speed.
  const bonus = throttle > 0 ? 1 + speedShare : 1;
  const forwardTop = (plow?.topSpeed ?? usualTop) * slow * bonus;
  const top = throttle > 0 ? forwardTop : engine.reverseTopSpeed;
  const share = (speed * Math.sign(throttle)) / top;
  const fade = clamp((1 - share) / engine.fadeShare, 0, 1);
  const factor = plow?.forceFactor ?? (boost ? tuning.boost.forceFactor : 1);
  return throttle * engine.forcePerRearWheelN * factor * fade * slow * bonus;
};

/** Steer, engine, brake and grip. Refer to `specs/005-one-truck/contracts/drive-truck.md`. */
export const driveTruck = (
  truck: Truck,
  command: Readonly<InputCommand>,
  tuning: TruckTuning
): void => {
  const { vehicle, state } = truck;
  const { suspension, brakes, grip } = tuning;
  const { speed } = state;
  const { throttle, handbrake } = command;

  const opposite = throttle * speed < 0 && Math.abs(speed) > brakes.standSpeed;
  const force =
    throttle === 0 || opposite || handbrake
      ? 0
      : engineForce(
          throttle,
          speed,
          state.boostActive,
          state.slowShare,
          state.speedShare,
          tuning,
          activePlow(truck)
        );
  let brake = 0;
  if (handbrake) brake = brakes.brake;
  else if (throttle === 0) brake = brakes.rollingBrake;
  else if (opposite) brake = brakes.brake * Math.abs(throttle);

  const braking = opposite || handbrake;
  state.brakeLights = braking;
  if (braking) {
    brake *= 1 - tuning.drift.brakeReduction * Math.abs(command.steer);
  }

  const steer = nextSteer(
    state.wheels[0].steerRad,
    command.steer,
    speed,
    tuning.steering
  );

  for (let i = 0; i < WHEEL_COUNT; i++) {
    const front = isFrontWheel(i);

    vehicle.setWheelSuspensionRestLength(i, suspension.restLength);
    vehicle.setWheelMaxSuspensionTravel(i, suspension.travel);
    vehicle.setWheelSuspensionStiffness(i, suspension.stiffness);
    vehicle.setWheelSuspensionCompression(i, suspension.compressionDamping);
    vehicle.setWheelSuspensionRelaxation(i, suspension.relaxationDamping);
    vehicle.setWheelMaxSuspensionForce(i, suspension.maxForceN);

    vehicle.setWheelSteering(i, front ? steer : 0);
    vehicle.setWheelEngineForce(i, front ? 0 : force);
    vehicle.setWheelBrake(i, brake);

    const frontSlip = braking ? grip.brakeFrontSlip : grip.frontSlip;
    const rearSlip = braking ? grip.brakeRearSlip : grip.rearSlip;
    vehicle.setWheelFrictionSlip(i, front ? frontSlip : rearSlip);
    const rearStiffness = braking
      ? grip.brakeRearSideStiffness
      : grip.rearSideStiffness;
    vehicle.setWheelSideFrictionStiffness(
      i,
      front ? grip.frontSideStiffness : rearStiffness
    );
  }
};
