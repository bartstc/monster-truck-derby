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
  jump: boolean;
  /** Puts the truck on its wheels, if the cooldown is over. */
  flip: boolean;
}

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
  | { t: "partDetached"; e: EntityId; part: PartId }
  | { t: "eliminated"; e: EntityId; by?: EntityId }
  /** The wheels touch the ground after a jump. `fallSpeed` is the vertical speed before the contact, in m/s. */
  | { t: "landed"; e: EntityId; fallSpeed: number }
  | { t: "pickup"; e: EntityId; kind: PowerupKind };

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
}

/** A pad has one powerup. When a truck takes it, the pad is empty for a time. */
export interface PadState {
  kind: PowerupKind;
  /** 0 when the powerup is on the pad. */
  respawnTicks: number;
}

export interface SimState {
  tick: number;
  rng: RngState;
  /** In ascending `id` order. */
  trucks: TruckState[];
  /** The same order as `ArenaData.pads`. */
  pads: PadState[];
}
