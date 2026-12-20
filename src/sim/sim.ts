import RAPIER, { type World } from "@dimforge/rapier3d-compat";

import { type ArenaData, createArena } from "./arena";
import { TRUCK_GROUPS } from "./collision-groups";
import { DT } from "./constants";
import { initRapier } from "./rapier";
import { type EntityId, type InputCommand, type SimState } from "./types";
import { applyAssists } from "./vehicle/assists";
import { driveTruck } from "./vehicle/drive";
import {
  copyTruckState,
  createTruck,
  createTruckState,
  readTruck,
  type Truck,
  type TruckSpawn,
} from "./vehicle/truck";

const GRAVITY = -9.81;

const NEUTRAL: Readonly<InputCommand> = {
  tick: 0,
  entity: 0,
  throttle: 0,
  steer: 0,
  brake: false,
  handbrake: false,
  boost: false,
  jump: false,
  flip: false,
};

export interface SimOptions {
  /** The start state of the generator. */
  seed: number;
  arena: ArenaData;
  /** The first truck gets the id 1, the next one gets 2. */
  trucks: readonly TruckSpawn[];
}

export class Sim {
  readonly prev: SimState;
  readonly curr: SimState;
  private readonly world: World;
  private readonly trucks: readonly Truck[];
  private readonly arena: ArenaData;
  private disposed = false;

  /** Loads the WASM of Rapier first. The sim reads the tuning objects in each tick and never changes them. */
  static async create(options: SimOptions): Promise<Sim> {
    await initRapier();
    return new Sim(options);
  }

  private constructor({ seed, arena, trucks }: SimOptions) {
    this.arena = arena;
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.world.timestep = DT;
    createArena(this.world, arena);

    this.prev = {
      tick: 0,
      rng: { seed },
      trucks: trucks.map((t, i) => createTruckState(i + 1, t)),
    };
    this.curr = {
      tick: 0,
      rng: { seed },
      trucks: trucks.map((t, i) => createTruckState(i + 1, t)),
    };
    this.trucks = trucks.map(({ tuning }, i) =>
      createTruck(this.world, this.curr.trucks[i], tuning)
    );
  }

  /** Advances the sim by one tick of `DT` seconds. Nothing else can change the sim. */
  step(commands: readonly InputCommand[]): void {
    this.prev.tick = this.curr.tick;
    this.prev.rng.seed = this.curr.rng.seed;
    for (let i = 0; i < this.trucks.length; i++) {
      copyTruckState(this.curr.trucks[i], this.prev.trucks[i]);
    }
    this.curr.tick += 1;
    this.world.gravity.y = GRAVITY * this.arena.gravityScale;

    for (const truck of this.trucks) {
      const { state, tuning } = truck;
      const command = this.commandOf(state.id, commands);
      applyAssists(truck, command, tuning);
      const righting = state.selfRightPhase === "righting";
      driveTruck(truck, righting ? NEUTRAL : command, tuning);
      truck.vehicle.updateVehicle(DT, undefined, TRUCK_GROUPS);
    }
    this.world.step();
    for (const truck of this.trucks) readTruck(truck);
  }

  /** The lines of all colliders, for the debug tools. */
  debugLines(): { vertices: Float32Array; colors: Float32Array } {
    return this.world.debugRender();
  }

  /** The complete physics world as bytes, for the golden hash. */
  takeSnapshot(): Uint8Array {
    return this.world.takeSnapshot();
  }

  /** Frees the WASM memory. You can call this more than once. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.world.free();
  }

  /** The one place where a command reaches a truck. A later stun replaces the command here. */
  private commandOf(
    id: EntityId,
    commands: readonly InputCommand[]
  ): Readonly<InputCommand> {
    for (const command of commands) if (command.entity === id) return command;
    return NEUTRAL;
  }
}
