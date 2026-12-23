import { type EntityId, type SimEvent, type TruckState } from "@/sim/types";

type Trucks = readonly Readonly<Pick<TruckState, "id" | "hp">>[];

/** Selects the truck that the camera and the HUD show: the player, and after the elimination another truck. */
export class Spectator {
  /** The index of a truck is its id - 1. */
  watchedId: EntityId;
  private attackerId: EntityId = 0;
  /** The tick when the view leaves the wreck, or 0. */
  private leaveTick = 0;
  private lastSteer = 0;

  constructor(
    private readonly playerId: EntityId,
    private readonly delayTicks: number
  ) {
    this.watchedId = playerId;
  }

  /** Call it one time after each sim step. Gives true when `watchedId` changes. */
  update(
    trucks: Trucks,
    events: readonly Readonly<SimEvent>[],
    steer: number,
    tick: number
  ): boolean {
    // Also while the player drives, so that a key that is held at the elimination is not a press.
    const pressed = steer !== 0 && steer !== this.lastSteer;
    this.lastSteer = steer;
    if (trucks[this.playerId - 1].hp > 0) return false;

    for (const event of events) {
      if (event.t !== "eliminated" || event.e !== this.watchedId) continue;
      this.attackerId = event.by ?? 0;
      this.leaveTick = tick + this.delayTicks;
    }
    if (pressed) return this.watch(this.nextAlive(trucks, steer > 0 ? 1 : -1));
    if (this.leaveTick === 0 || tick < this.leaveTick) return false;
    const attackerAlive =
      this.attackerId > 0 && trucks[this.attackerId - 1].hp > 0;
    return this.watch(
      attackerAlive ? this.attackerId : this.nextAlive(trucks, 1)
    );
  }

  private watch(id: EntityId): boolean {
    const changed = id !== this.watchedId;
    this.watchedId = id;
    this.leaveTick = 0;
    return changed;
  }

  /** The watched truck stays if no other truck has HP. */
  private nextAlive(trucks: Trucks, direction: 1 | -1): EntityId {
    const count = trucks.length;
    for (let i = 1; i < count; i++) {
      const index = (this.watchedId - 1 + direction * i + count) % count;
      if (trucks[index].hp > 0) return trucks[index].id;
    }
    return this.watchedId;
  }
}
