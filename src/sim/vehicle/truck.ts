import RAPIER, {
  type ColliderDesc,
  type DynamicRayCastVehicleController,
  type RigidBody,
  type World,
} from "@dimforge/rapier3d-deterministic-compat";

import { type SpawnPoint } from "../arena";
import { NO_CONTACT_GROUPS, TRUCK_GROUPS } from "../collision-groups";
import { detCos, detSin } from "../math/det";
import { copyQuat, copyVec, dot, forwardOf } from "../math/vec";
import { type EntityId, type Quat, type TruckState } from "../types";

/** The data of one truck type, `src/data/trucks/<type>.json`. Lengths in m, speeds in m/s. */
export interface TruckTuning {
  maxHp: number;
  /** The sim reads these values only when it creates the truck. */
  body: {
    halfWidth: number;
    halfHeight: number;
    halfLength: number;
    massKg: number;
    /** Share of the mass in a flat box at `lowMassY`. */
    lowMassShare: number;
    lowMassY: number;
    friction: number;
    restitution: number;
    /** The corners of the hood, the cabin and the roll cage on the left side: [x, y, z] from the chassis center. */
    shell: number[][];
    wheelRadius: number;
    wheelWidth: number;
    /** Smaller than the tire, so that the ray of the wheel touches the ground first. */
    wheelColliderRadius: number;
    /** The connection points of the wheels, relative to the chassis center. */
    wheelX: number;
    wheelY: number;
    wheelZ: number;
  };
  suspension: {
    restLength: number;
    travel: number;
    stiffness: number;
    compressionDamping: number;
    relaxationDamping: number;
    /** The default of Rapier (6,000 N) does not hold a truck of 2,000 kg or more. */
    maxForceN: number;
  };
  engine: {
    forcePerRearWheelN: number;
    topSpeed: number;
    reverseTopSpeed: number;
    /** The force fades to 0 over this last share of the top speed. */
    fadeShare: number;
  };
  steering: {
    maxSteerRad: number;
    rateRadPerSecond: number;
    fastSpeed: number;
    /** Above `fastSpeed`, the maximum angle is smaller by this share. */
    fastReduction: number;
  };
  brakes: { brake: number; rollingBrake: number; standSpeed: number };
  grip: {
    frontSlip: number;
    rearSlip: number;
    /** Both axles get less grip while the truck brakes, so the truck keeps its speed in a drift. */
    brakeFrontSlip: number;
    brakeRearSlip: number;
    frontSideStiffness: number;
    /** Lower than the front, so the rear slides a little in each turn. */
    rearSideStiffness: number;
    brakeRearSideStiffness: number;
  };
  drift: {
    /** The sine of the slide angle that a full steer gets in a turn, with boost and with a brake. */
    turnSine: number;
    boostSine: number;
    brakeSine: number;
    /** The torque for a difference of 1 in the sine. */
    torqueNm: number;
    /** Stops the rotation when the slide is larger than its target. With boost, it slows each change of the slide. */
    dampingNms: number;
    /** The speed that the throttle gives back in a slide. With about 1.4, a full turn keeps its speed. */
    speedKeep: number;
    /** The assist starts at this speed, and it is complete at two times this speed. */
    minSpeed: number;
    /** With a full steer, the brake is weaker by this share. */
    brakeReduction: number;
  };
  boost: {
    forceFactor: number;
    topSpeed: number;
    startSpeedIncrease: number;
    /** The sine of the angle that the nose gets when the boost starts on the ground. */
    noseLiftSine: number;
    /** The side force of a full steer for each front wheel that the boost holds in the air. */
    airWheelSteerN: number;
    /** The change of this force in each second, as a share of a full steer. A jump of the force feels like a lag. */
    airSteerRatePerSecond: number;
    /** The torque for a difference of 1 in the sine. */
    noseLiftTorqueNm: number;
    noseLiftDampingNms: number;
    restartSeconds: number;
    durationSeconds: number;
    fillSeconds: number;
  };
  assists: {
    airPitchTorqueNm: number;
    airYawTorqueNm: number;
    airUprightTorqueNm: number;
    /** Force = downforce × speed². */
    downforce: number;
  };
  selfRight: {
    maxUpDot: number;
    maxSpeed: number;
    waitSeconds: number;
    durationSeconds: number;
    liftHeight: number;
    cooldownSeconds: number;
  };
  /** The power of the type. A type has one power at most. */
  thunder?: ThunderTuning;
  fullSend?: FullSendTuning;
  cryo?: CryoTuning;
  stampede?: StampedeTuning;
  ignite?: IgniteTuning;
  sting?: StingTuning;
  spikes?: SpikesTuning;
  plow?: PlowTuning;
  wreckingBall?: WreckingBallTuning;
  blades?: BladesTuning;
}

/** The times of a power that waits for a short warning and then works for a fixed time. */
export interface WarnedPowerTuning {
  /** The time from the press to the active time. The power has no effect in this time. */
  telegraphSeconds: number;
  activeSeconds: number;
  /** From the end of the active time. */
  cooldownSeconds: number;
  /** After a stun or a freeze in the warning. */
  stopCooldownSeconds: number;
}

/** Hidden Spikes: the start pushes the near trucks away. Then the attacker takes the damage of its own hit. */
export interface SpikesTuning extends WarnedPowerTuning {
  /** One hit returns at most this share of the maximum HP of the attacker. */
  maxReturnShare: number;
  /** In m, from the center of the truck. */
  pushRadius: number;
  /** In m/s. A pushed truck gets this speed away from the spikes, and `pushUpShare` of it up. */
  pushSpeed: number;
  pushUpShare: number;
}

/** Plow: for a short time the truck is heavier, stronger and faster, but it steers less. */
export interface PlowTuning extends WarnedPowerTuning {
  /** The physics and the damage rule use the mass multiplied by it. */
  massFactor: number;
  forceFactor: number;
  /** In m/s. */
  topSpeed: number;
  /** The share of the steer command that stays. */
  steerShare: number;
}

/** Wrecking Ball: a steel ball goes around the truck and hits the near trucks. Lengths in m. */
export interface WreckingBallTuning extends WarnedPowerTuning {
  /** The number of full turns in `activeSeconds`. */
  turns: number;
  /** From the center of the truck to the center of the ball. */
  radius: number;
  /** The ball hits a truck when its center is nearer than this to the ball. */
  hitRadius: number;
  /** The share of the maximum HP of the target, for each hit. */
  damageShare: number;
  /** In m/s, along the path of the ball. */
  pushSpeed: number;
}

/** Blades: a box on each side of the truck cuts the trucks in it. Lengths in m. */
export interface BladesTuning extends WarnedPowerTuning {
  /** Along the truck. */
  length: number;
  /** Out from the outer side of the tires. */
  reach: number;
  /** The share of the maximum HP of the target, for each cut. */
  damageShare: number;
  /** The time until the same truck can get a new cut. */
  repeatSeconds: number;
  /** For each truck in one use. */
  maxCuts: number;
}

/** Sting: a small dash in the direction of the nose, and more damage for the first punch after it. */
export interface StingTuning {
  /** The time of the dash. */
  launchSeconds: number;
  /** In m/s. The dash adds it in `launchSeconds`, but never above `speedLimit`. */
  addedSpeed: number;
  speedLimit: number;
  /** In m/s². It slows the truck down to its usual top speed. */
  overspeedDrag: number;
  /** From the press. */
  bonusSeconds: number;
  /** The damage of the first punch in `bonusSeconds` is multiplied by it. */
  damageFactor: number;
  /** A punch with less damage, before the bonus, does not use the bonus. */
  minDamage: number;
  /** From the press. */
  cooldownSeconds: number;
  minGroundedWheels: number;
}

/** Full Send: a short charge, then a launch in the direction of the nose. */
export interface FullSendTuning {
  chargeSeconds: number;
  /** The launch adds `addedSpeed` in equal steps in this time. */
  launchSeconds: number;
  /** In m/s. */
  addedSpeed: number;
  /** The launch never makes the truck faster than this, in m/s. */
  speedLimit: number;
  /** Above its top speed the truck loses this speed, in m/s². */
  overspeedDrag: number;
  /** From the launch. */
  cooldownSeconds: number;
  /** After a stun or a freeze in the charge. */
  stopCooldownSeconds: number;
  minGroundedWheels: number;
}

/** Cryo Mode: a frost trail that slows, and punches that chill and then freeze. */
export interface CryoTuning {
  activeSeconds: number;
  cooldownSeconds: number;
  /** A new trail segment after this time. */
  dropSeconds: number;
  trailSeconds: number;
  /** A truck nearer than this to a segment is on the trail. In m. */
  trailRadius: number;
  trailSlowShare: number;
  trailSlowSeconds: number;
  chillShare: number;
  chillSeconds: number;
  minDamage: number;
  freezeSeconds: number;
  freezeImmuneSeconds: number;
  /** Shatter: the added share of the damage for the first ram on a truck that this truck froze. */
  shatterBonus: number;
}

/** Stampede: the next hit in the load time pushes the target away, and the trucks near it a little. */
export interface StampedeTuning {
  loadSeconds: number;
  cooldownSeconds: number;
  missCooldownShare: number;
  minDamage: number;
  /** The speed that the push gives to the target, away from the attacker. In m/s. */
  targetSpeed: number;
  /** From the target. In m. */
  radius: number;
  /** The speed that the push gives to the trucks near the target, away from it. In m/s. */
  areaSpeed: number;
  /** The upward part of a push, as a share of its speed. */
  upShare: number;
}

/** Ignite: after a telegraph, each punch in the active time sets the target on fire. A crash passes the fire on. */
export interface IgniteTuning {
  /** The time from the press to the active time. A punch in this time does not ignite. */
  telegraphSeconds: number;
  activeSeconds: number;
  cooldownSeconds: number;
  /** A hit with less damage does not ignite and does not pass the fire on. */
  minDamage: number;
  burnSeconds: number;
  /** The share of the maximum HP of the target, each second. */
  damageShare: number;
  /** False: only a punch ignites. */
  spread: boolean;
  /** A fire with less time than this does not go to a different truck. */
  spreadMinRemainingSeconds: number;
  /** The radius of the effect at an ignition. It does not change who burns. In m. */
  radius: number;
}

/** Thunder Punch: the next hit in the load time stuns the target and the trucks near it. */
export interface ThunderTuning {
  loadSeconds: number;
  cooldownSeconds: number;
  /** The share of the cooldown after a load time without a hit. */
  missCooldownShare: number;
  /** A hit with less damage does not release the power. */
  minDamage: number;
  /** From the target. In m. */
  radius: number;
  stunSeconds: number;
}

export interface TruckSpawn {
  type: string;
  tuning: TruckTuning;
  point: SpawnPoint;
}

export interface Truck {
  readonly tuning: TruckTuning;
  readonly body: RigidBody;
  readonly vehicle: DynamicRayCastVehicleController;
  /** The entry in the current `SimState`. */
  readonly state: TruckState;
  /** The wheel turns before the last restore, in rad. A new controller starts at 0. */
  readonly spinOffsets: readonly number[];
}

export const NO_SPIN: readonly number[] = [0, 0, 0, 0];

export const WHEEL_COUNT = 4;
export const isFrontWheel = (index: number): boolean => index < 2;

const DOWN = { x: 0, y: -1, z: 0 };
const HALF_SQRT = Math.sqrt(0.5);
const AXLE = { x: -1, y: 0, z: 0 };
const forward = { x: 0, y: 0, z: 0 };

const WHEEL_SIDES = 16;

/**
 * AIDEV-NOTE: Rapier needs much time for a cylinder on a triangle mesh: 2.7 ms for each tick with 8 trucks. A hull with
 * 16 sides needs 0.6 ms, and an online correction repeats up to 12 ticks in one frame (D123).
 */
const wheelShape = (
  halfWidth: number,
  radius: number,
  meshFloor: boolean
): ColliderDesc => {
  if (!meshFloor) return RAPIER.ColliderDesc.cylinder(halfWidth, radius);

  const points = Array.from({ length: WHEEL_SIDES }, (_, i) => {
    const angle = (i * 2 * Math.PI) / WHEEL_SIDES;
    const x = radius * detCos(angle);
    const z = radius * detSin(angle);
    return [x, halfWidth, z, x, -halfWidth, z];
  });
  const hull = RAPIER.ColliderDesc.convexHull(new Float32Array(points.flat()));
  if (!hull) throw new Error("The wheel of the truck has no volume.");
  return hull;
};

/**
 * The shapes that the player sees outside of the chassis box. They have no mass, so they do not change the driving.
 * AIDEV-NOTE: The wheel cylinders stay where the suspension is shortest. A cylinder that follows the suspension would
 * hit the floor before the ray at a landing.
 */
const addOuterColliders = (
  world: World,
  body: RigidBody,
  { body: size, suspension }: TruckTuning,
  meshFloor: boolean
): void => {
  const add = (desc: ColliderDesc) =>
    world.createCollider(
      desc
        .setMass(0)
        .setFriction(size.friction)
        .setRestitution(size.restitution)
        .setCollisionGroups(TRUCK_GROUPS),
      body
    );

  const shell = RAPIER.ColliderDesc.convexHull(
    new Float32Array(size.shell.flatMap(([x, y, z]) => [x, y, z, -x, y, z]))
  );
  if (!shell) throw new Error("The shell of the truck has no volume.");
  add(shell);

  const y = size.wheelY - (suspension.restLength - suspension.travel);
  for (const x of [size.wheelX, -size.wheelX]) {
    for (const z of [size.wheelZ, -size.wheelZ]) {
      add(
        wheelShape(size.wheelWidth / 2, size.wheelColliderRadius, meshFloor)
          .setTranslation(x, y, z)
          // The axis of a cylinder is Y. This turns it to X.
          .setRotation({ x: 0, y: 0, z: HALF_SQRT, w: HALF_SQRT })
      );
    }
  }
};

/** Yaw, and then roll around the forward axis. */
const spawnRotation = (point: SpawnPoint): Quat => {
  const roll = point.rollRad ?? 0;
  const sy = detSin(point.yawRad / 2);
  const cy = detCos(point.yawRad / 2);
  const sr = detSin(roll / 2);
  const cr = detCos(roll / 2);
  return { x: sy * sr, y: sy * cr, z: cy * sr, w: cy * cr };
};

export const createTruckState = (
  id: EntityId,
  spawn: TruckSpawn,
  truckCount = 1
): TruckState => {
  const { x, y, z } = spawn.point;
  const rot = spawnRotation(spawn.point);
  return {
    id,
    type: spawn.type,
    pos: { x, y, z },
    rot,
    vel: { x: 0, y: 0, z: 0 },
    angVel: { x: 0, y: 0, z: 0 },
    speed: 0,
    hp: spawn.tuning.maxHp,
    maxHp: spawn.tuning.maxHp,
    hitCooldowns: Array.from({ length: truckCount }, () => 0),
    ballTurns: Array.from({ length: truckCount }, () => 0),
    bladeCuts: Array.from({ length: truckCount }, () => 0),
    bladeNext: Array.from({ length: truckCount }, () => 0),
    wheels: Array.from({ length: WHEEL_COUNT }, () => ({
      contact: false,
      suspensionLength: spawn.tuning.suspension.restLength,
      steerRad: 0,
      spinRad: 0,
    })),
    brakeLights: false,
    boostMeter: 1,
    boostActive: false,
    boostReady: true,
    boostRestartTicks: 0,
    airSteer: 0,
    slideSine: 0,
    selfRightPhase: "idle",
    selfRightTicks: 0,
    flipCooldownTicks: 0,
    rightingFromPos: { x, y, z },
    rightingFromRot: { ...rot },
    rightingToRot: { ...rot },
    shieldTicks: 0,
    speedTicks: 0,
    speedShare: 0,
    powerTicks: 0,
    powerCooldownTicks: 0,
    stunTicks: 0,
    stunImmuneTicks: 0,
    launchX: 0,
    launchZ: 0,
    slowTicks: 0,
    slowShare: 0,
    chillTicks: 0,
    frozenTicks: 0,
    frozenBy: 0,
    freezeImmuneTicks: 0,
    fireTicks: 0,
    fireOwner: 0,
    fireDealt: 0,
    rammedBy: 0,
    rammedTicks: 0,
    pitTicks: 0,
    pitBy: 0,
    spikesTicks: 0,
    trapDealt: 0,
  };
};

/** The vehicle controller is not a part of the world snapshot, so a restore calls this again for each truck. */
export const createVehicle = (
  world: World,
  body: RigidBody,
  tuning: TruckTuning
): DynamicRayCastVehicleController => {
  const size = tuning.body;
  const vehicle = world.createVehicleController(body);
  vehicle.indexUpAxis = 1;
  vehicle.setIndexForwardAxis = 2;
  for (let i = 0; i < WHEEL_COUNT; i++) {
    const connection = {
      x: i % 2 === 0 ? size.wheelX : -size.wheelX,
      y: size.wheelY,
      z: isFrontWheel(i) ? size.wheelZ : -size.wheelZ,
    };
    vehicle.addWheel(
      connection,
      DOWN,
      AXLE,
      tuning.suspension.restLength,
      size.wheelRadius
    );
  }

  return vehicle;
};

/** `meshFloor`: the floor of the arena is a triangle mesh. */
export const createTruck = (
  world: World,
  state: TruckState,
  tuning: TruckTuning,
  meshFloor = false
): Truck => {
  const size = tuning.body;
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(state.pos.x, state.pos.y, state.pos.z)
      .setRotation(state.rot)
      .setCcdEnabled(true)
      .setCanSleep(false)
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(size.halfWidth, size.halfHeight, size.halfLength)
      .setMass(size.massKg * (1 - size.lowMassShare))
      .setFriction(size.friction)
      .setRestitution(size.restitution)
      .setCollisionGroups(TRUCK_GROUPS),
    body
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(size.halfWidth, 0.1, size.halfLength)
      .setTranslation(0, size.lowMassY, 0)
      .setMass(size.massKg * size.lowMassShare)
      .setCollisionGroups(NO_CONTACT_GROUPS),
    body
  );

  addOuterColliders(world, body, tuning, meshFloor);

  const vehicle = createVehicle(world, body, tuning);

  return { tuning, body, vehicle, state, spinOffsets: NO_SPIN };
};

/** Changes the mass of the truck to `massKg` multiplied by `factor`. The center of mass stays. */
export const setMassFactor = (
  { body, tuning }: Truck,
  factor: number
): void => {
  const { massKg, lowMassShare } = tuning.body;
  // The first two colliders of `createTruck`. The others have no mass.
  body.collider(0).setMass(massKg * (1 - lowMassShare) * factor);
  body.collider(1).setMass(massKg * lowMassShare * factor);
  body.recomputeMassPropertiesFromColliders();
};

/** Copies the result of the physics step to the state. */
export const readTruck = ({
  body,
  vehicle,
  state,
  spinOffsets,
}: Truck): void => {
  body.translation(state.pos);
  body.rotation(state.rot);
  body.linvel(state.vel);
  body.angvel(state.angVel);
  forwardOf(state.rot, forward);
  state.speed = dot(state.vel, forward);

  for (let i = 0; i < WHEEL_COUNT; i++) {
    const wheel = state.wheels[i];
    wheel.contact = vehicle.wheelIsInContact(i);
    wheel.suspensionLength =
      vehicle.wheelSuspensionLength(i) ?? wheel.suspensionLength;
    wheel.steerRad = vehicle.wheelSteering(i) ?? 0;
    wheel.spinRad = spinOffsets[i] + (vehicle.wheelRotation(i) ?? 0);
  }
};

export const copyTruckState = (
  from: Readonly<TruckState>,
  out: TruckState
): void => {
  out.id = from.id;
  out.type = from.type;
  copyVec(from.pos, out.pos);
  copyQuat(from.rot, out.rot);
  copyVec(from.vel, out.vel);
  copyVec(from.angVel, out.angVel);
  out.speed = from.speed;
  out.hp = from.hp;
  out.maxHp = from.maxHp;
  for (let i = 0; i < from.hitCooldowns.length; i++) {
    out.hitCooldowns[i] = from.hitCooldowns[i];
    out.ballTurns[i] = from.ballTurns[i];
    out.bladeCuts[i] = from.bladeCuts[i];
    out.bladeNext[i] = from.bladeNext[i];
  }
  for (let i = 0; i < WHEEL_COUNT; i++) {
    out.wheels[i].contact = from.wheels[i].contact;
    out.wheels[i].suspensionLength = from.wheels[i].suspensionLength;
    out.wheels[i].steerRad = from.wheels[i].steerRad;
    out.wheels[i].spinRad = from.wheels[i].spinRad;
  }
  out.brakeLights = from.brakeLights;
  out.boostMeter = from.boostMeter;
  out.boostActive = from.boostActive;
  out.boostReady = from.boostReady;
  out.boostRestartTicks = from.boostRestartTicks;
  out.airSteer = from.airSteer;
  out.slideSine = from.slideSine;
  out.selfRightPhase = from.selfRightPhase;
  out.selfRightTicks = from.selfRightTicks;
  out.flipCooldownTicks = from.flipCooldownTicks;
  copyVec(from.rightingFromPos, out.rightingFromPos);
  copyQuat(from.rightingFromRot, out.rightingFromRot);
  copyQuat(from.rightingToRot, out.rightingToRot);
  out.shieldTicks = from.shieldTicks;
  out.speedTicks = from.speedTicks;
  out.speedShare = from.speedShare;
  out.powerTicks = from.powerTicks;
  out.powerCooldownTicks = from.powerCooldownTicks;
  out.stunTicks = from.stunTicks;
  out.stunImmuneTicks = from.stunImmuneTicks;
  out.launchX = from.launchX;
  out.launchZ = from.launchZ;
  out.slowTicks = from.slowTicks;
  out.slowShare = from.slowShare;
  out.chillTicks = from.chillTicks;
  out.frozenTicks = from.frozenTicks;
  out.frozenBy = from.frozenBy;
  out.freezeImmuneTicks = from.freezeImmuneTicks;
  out.fireTicks = from.fireTicks;
  out.fireOwner = from.fireOwner;
  out.fireDealt = from.fireDealt;
  out.rammedBy = from.rammedBy;
  out.rammedTicks = from.rammedTicks;
  out.pitTicks = from.pitTicks;
  out.pitBy = from.pitBy;
  out.spikesTicks = from.spikesTicks;
  out.trapDealt = from.trapDealt;
};
