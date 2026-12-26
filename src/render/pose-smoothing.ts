import { type Object3D, Quaternion, Vector3 } from "three";

import { type TruckState } from "@/sim/types";

/** A larger correction is a jump in the game, so the picture shows it immediately. */
const MAX_METERS = 5;
const IDENTITY = new Quaternion();

/**
 * Hides the corrections of a rollback. The picture of a truck starts at its old place, and then moves to the correct one.
 * Only the picture does this. The sim never reads it.
 */
export class PoseSmoothing {
  private readonly oldPositions: Vector3[];
  private readonly oldRotations: Quaternion[];
  private readonly positions: Vector3[];
  private readonly rotations: Quaternion[];
  private readonly rotation = new Quaternion();

  constructor(
    trucks: number,
    /** After this time, in s, 5% of a correction is left. */
    private readonly seconds: number
  ) {
    const vectors = () => Array.from({ length: trucks }, () => new Vector3());
    const turns = () => Array.from({ length: trucks }, () => new Quaternion());
    this.oldPositions = vectors();
    this.oldRotations = turns();
    this.positions = vectors();
    this.rotations = turns();
  }

  /** Call it directly before a rollback. */
  capture(trucks: readonly Readonly<TruckState>[]): void {
    for (let i = 0; i < trucks.length; i++) {
      const { pos, rot } = trucks[i];
      this.oldPositions[i].set(pos.x, pos.y, pos.z);
      this.oldRotations[i].set(rot.x, rot.y, rot.z, rot.w);
    }
  }

  /** Call it directly after a rollback, at the same tick. */
  correct(trucks: readonly Readonly<TruckState>[]): void {
    for (let i = 0; i < trucks.length; i++) {
      const { pos, rot } = trucks[i];
      const offset = this.positions[i].add(this.oldPositions[i]);
      offset.x -= pos.x;
      offset.y -= pos.y;
      offset.z -= pos.z;
      this.rotation.set(rot.x, rot.y, rot.z, rot.w).invert();
      this.rotations[i].multiply(this.oldRotations[i]).multiply(this.rotation);
      if (offset.length() <= MAX_METERS) continue;
      offset.set(0, 0, 0);
      this.rotations[i].identity();
    }
  }

  /** Call it one time in each frame, before `apply`. */
  update(deltaSeconds: number): void {
    const rest = Math.exp((-3 * deltaSeconds) / this.seconds);
    for (let i = 0; i < this.positions.length; i++) {
      this.positions[i].multiplyScalar(rest);
      this.rotations[i].slerp(IDENTITY, 1 - rest);
    }
  }

  /** Moves the picture of the truck with this index. */
  apply(index: number, object: Object3D): void {
    object.position.add(this.positions[index]);
    object.quaternion.premultiply(this.rotations[index]);
  }
}
