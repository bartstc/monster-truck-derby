import { type RngState } from "./rng";

/** Increases by one for each spawn. A match never uses the same id twice. */
export type EntityId = number;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat extends Vec3 {
  w: number;
}

export type PartId = "bumper" | "hood" | "door" | "wheel";

export type PowerupKind = "boost" | "repair" | "shield";

/** The active power of a truck type. */
export type PowerId =
  | "thunder"
  | "fullSend"
  | "cryo"
  | "stampede"
  | "ignite"
  | "sting"
  | "spikes"
  | "plow"
  | "wreckingBall"
  | "blades";

/** The only input of the sim. The keyboard and the bots make the same command. */
export interface InputCommand {
  tick: number;
  entity: EntityId;
  /** -1..1 */
  throttle: number;
  /** -1..1 */
  steer: number;
  brake: boolean;
  handbrake: boolean;
  boost: boolean;
  /** Uses the power of the truck type, if it is ready. */
  power: boolean;
  /** Puts the truck on its wheels, if the cooldown is over. */
  flip: boolean;
}

/** The traps of an arena that need a push. */
export type TrapKind = "pit" | "spikes" | "barrel";

export type SimEvent =
  | {
      t: "hit";
      a: EntityId;
      b: EntityId;
      dmg: number;
      impulse: number;
      crush: boolean;
      pos: Vec3;
    }
  /** A truck hits a wall or an obstacle. `impulse` is the contact impulse, in N·s. */
  | { t: "wallHit"; e: EntityId; dmg: number; impulse: number; pos: Vec3 }
  | { t: "partDetached"; e: EntityId; part: PartId }
  | { t: "eliminated"; e: EntityId; by?: EntityId }
  /** The wheels touch the ground after a jump. `fallSpeed` is the vertical speed before the contact, in m/s. */
  | { t: "landed"; e: EntityId; fallSpeed: number }
  | { t: "pickup"; e: EntityId; kind: PowerupKind }
  /** A power releases at `pos`. It affects the trucks within `radius` m. */
  | { t: "power"; e: EntityId; power: PowerId; pos: Vec3; radius: number }
  /** A power of `a` damages `b` without a contact of the trucks. It starts no other power. `dmg` is the HP that `b` lost. */
  | {
      t: "powerHit";
      a: EntityId;
      b: EntityId;
      power: PowerId;
      dmg: number;
      pos: Vec3;
    }
  /**
   * A truck hits the spikes, starts to burn in a pit, or is near an exploding barrel. `by` is the truck that pushed it. `dmg` is the HP that it lost
   * in this tick. The damage of the burn after it has no event.
   */
  | {
      t: "trapHit";
      trap: TrapKind;
      e: EntityId;
      dmg: number;
      pos: Vec3;
      by?: EntityId;
    }
  /** A barrel explodes. `by` is the truck that gets the credit for the chain. */
  | { t: "explosion"; by: EntityId; pos: Vec3 };

export interface WheelState {
  contact: boolean;
  /** From the connection point on the chassis to the wheel center, in meters. */
  suspensionLength: number;
  /** Positive turns the wheel to +X, the left side of the truck. */
  steerRad: number;
  /** Increases when the wheel rolls forward. */
  spinRad: number;
}

export type SelfRightPhase = "idle" | "lying" | "righting";

export interface TruckState {
  id: EntityId;
  /** The name of the file in `src/data/trucks/`. */
  type: string;
  pos: Vec3;
  rot: Quat;
  vel: Vec3;
  angVel: Vec3;
  /** Signed speed along the forward axis, in m/s. */
  speed: number;
  /** 0 is a wreck. It stays in the arena and does not drive. */
  hp: number;
  maxHp: number;
  /**
   * Ticks until a contact gives damage again, with the same index as `SimState.trucks`. A pair uses only the array of
   * its first truck. The own index of a truck is for the walls.
   */
  hitCooldowns: number[];
  /** The turn of the Wrecking Ball in which each truck was hit last, with the same index as `SimState.trucks`. */
  ballTurns: number[];
  /** Blades: the number of cuts of each truck in this use, with the same index as `SimState.trucks`. */
  bladeCuts: number[];
  /** Blades: the tick of the active time from which each truck can get a new cut, with the same index. */
  bladeNext: number[];
  /** Front left, front right, rear left, rear right. */
  wheels: WheelState[];
  /** The truck brakes. Reverse does not turn them on. */
  brakeLights: boolean;
  /** 0..1 */
  boostMeter: number;
  boostActive: boolean;
  /** The boost key was released since the last use. */
  boostReady: boolean;
  /** Ticks until a start of the boost gives its impulse again. */
  boostRestartTicks: number;
  /** -1..1. The steer of the front wheels that the boost holds in the air. It changes slowly. */
  airSteer: number;
  /** The sine of the slide angle in the previous tick. Positive when the nose points to the right of the movement. */
  slideSine: number;
  selfRightPhase: SelfRightPhase;
  /** Ticks in the current phase. */
  selfRightTicks: number;
  flipCooldownTicks: number;
  rightingFromPos: Vec3;
  rightingFromRot: Quat;
  rightingToRot: Quat;
  /** Ticks until the shield ends. The truck gets less damage while it is above 0. */
  shieldTicks: number;
  /** Ticks until the speed powerup ends. The engine has `1 + speedShare` of its force and forward top speed. */
  speedTicks: number;
  speedShare: number;
  /** Ticks until a loaded power ends. 0 when the power is not loaded. */
  powerTicks: number;
  /** Ticks until the power is ready again. */
  powerCooldownTicks: number;
  /** Ticks until the stun ends. A stunned truck gets neutral commands, but its physics continues. */
  stunTicks: number;
  /** Ticks until a new stun can start. It includes the current stun. */
  stunImmuneTicks: number;
  /** The horizontal direction of Full Send or Sting. Both are 0 when no launch and no overspeed is active. */
  launchX: number;
  launchZ: number;
  /** Ticks until the slow ends. The engine has `1 - slowShare` of its force and top speed. */
  slowTicks: number;
  slowShare: number;
  /** Ticks until the Chill of a Cryo punch ends. A second Cryo punch in this time freezes the truck. */
  chillTicks: number;
  /** Ticks until the freeze ends. A frozen truck gets neutral commands, like a stunned truck. */
  frozenTicks: number;
  /** The truck that made the freeze. It has no meaning when `frozenTicks` is 0. */
  frozenBy: EntityId;
  /** Ticks until a new freeze can start. It includes the current freeze. */
  freezeImmuneTicks: number;
  /** Ticks until the fire of Ignite ends. 0 when the truck does not burn. */
  fireTicks: number;
  /** The truck that gets the damage of the fire. It has no meaning when `fireTicks` is 0. */
  fireOwner: EntityId;
  /** The fire damage that this truck gave to other trucks in the match. */
  fireDealt: number;
  /** The last truck that rammed this one. It has no meaning when `rammedTicks` is 0. */
  rammedBy: EntityId;
  /** Ticks until the trap damage of this truck no longer counts for `rammedBy`. */
  rammedTicks: number;
  /** Ticks until the burn of a fire pit ends. 0 when the truck does not burn. */
  pitTicks: number;
  /** The truck that gets the damage of the pit, or 0. It has no meaning when `pitTicks` is 0. */
  pitBy: EntityId;
  /** Ticks until spikes can hit the truck again. */
  spikesTicks: number;
  /** The trap damage of the trucks that this truck pushed, in the match. */
  trapDealt: number;
}

/** A segment of a frost trail on the floor. `ticks` is 0 for a free slot. */
export interface TrailState {
  /** The truck that made the segment. Its own trail has no effect on it. */
  owner: EntityId;
  power: PowerId;
  x: number;
  z: number;
  ticks: number;
}

/** A pad has one powerup, always of the same type. When a truck takes it, the pad is empty for a time. */
export interface PadState {
  kind: PowerupKind;
  /** 0 when the powerup is on the pad. */
  respawnTicks: number;
}

/** An obstacle that a truck can push: a car, a barrel, a tire stack or a cart. */
export interface MovableState {
  /** A key of `movables` in `src/data/obstacles.json`. */
  type: string;
  /** The center of the body. */
  pos: Vec3;
  rot: Quat;
  vel: Vec3;
  /** A crushed car has half of its height for the rest of the match. */
  crushed: boolean;
}

/** An explosive barrel. A truck pushes it away, and it explodes at the place where it is at the end of the fuse. */
export interface BarrelState {
  /** The center of the barrel. */
  pos: Vec3;
  rot: Quat;
  phase: "idle" | "lit" | "gone";
  /** Ticks until the explosion. It has no meaning when the barrel is not lit. */
  fuseTicks: number;
  /** The truck that gets the credit. 0 before the barrel is lit. */
  by: EntityId;
  /** The index of the first barrel of the chain. */
  root: number;
  /** Only for the first barrel of a chain: the share of max HP that the chain took, with the index of `SimState.trucks`. */
  chainShares: number[];
}

export interface SimState {
  tick: number;
  rng: RngState;
  /** In ascending `id` order. */
  trucks: TruckState[];
  /** The same order as `ArenaData.pads`. */
  pads: PadState[];
  /** A pool with a fixed length. A free slot has `ticks` 0. */
  trails: TrailState[];
  /** The same order as `ArenaData.movables`. */
  movables: MovableState[];
  /** The same order as `ArenaData.barrels`. */
  barrels: BarrelState[];
}
