/** Increases by one for each spawn. A match never uses the same id twice. */
export type EntityId = number;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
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
  | { t: "pickup"; e: EntityId; kind: PowerupKind };

export interface SimState {
  tick: number;
}
