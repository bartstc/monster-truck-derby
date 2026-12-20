import RAPIER, { type Collider, type World } from "@dimforge/rapier3d-compat";

import { type ArenaData, createArena } from "./arena";
import { TRUCK_GROUPS } from "./collision-groups";
import { burnTrucks } from "./combat/burn-trucks";
import { type CombatTuning } from "./combat/damage";
import { detectLandings } from "./combat/detect-landings";
import { resolveHits } from "./combat/resolve-hits";
import { DT } from "./constants";
import { initRapier } from "./rapier";
import {
  type EntityId,
  type InputCommand,
  type SimEvent,
  type SimState,
} from "./types";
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
  combat: CombatTuning;
  /** The first truck gets the id 1, the next one gets 2. */
  trucks: readonly TruckSpawn[];
}

export class Sim {
  readonly prev: SimState;
  readonly curr: SimState;
  /** The events of the last tick. The next step removes them. */
  readonly events: SimEvent[] = [];
  private readonly world: World;
  private readonly trucks: readonly Truck[];
  private readonly arena: ArenaData;
  private readonly combat: CombatTuning;
  /** The walls, the ramps and the blocks. */
  private readonly obstacles: readonly Collider[];
  private disposed = false;

  /** Loads the WASM of Rapier first. The sim reads the tuning objects in each tick and never changes them. */
  static async create(options: SimOptions): Promise<Sim> {
    await initRapier();
    return new Sim(options);
  }

  private constructor({ seed, arena, combat, trucks }: SimOptions) {
    this.arena = arena;
    this.combat = combat;
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.world.timestep = DT;
    this.obstacles = createArena(this.world, arena);

    this.prev = {
      tick: 0,
      rng: { seed },
      trucks: trucks.map((t, i) => createTruckState(i + 1, t, trucks.length)),
    };
    this.curr = {
      tick: 0,
      rng: { seed },
      trucks: trucks.map((t, i) => createTruckState(i + 1, t, trucks.length)),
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
    this.events.length = 0;
    this.world.gravity.y = GRAVITY * this.arena.gravityScale;

    for (const truck of this.trucks) {
      const { state, tuning } = truck;
      const command =
        state.hp > 0 ? this.commandOf(state.id, commands) : NEUTRAL;
      // A wreck gets no help, so it also stays on its roof.
      if (state.hp > 0) applyAssists(truck, command, tuning);
      const righting = state.selfRightPhase === "righting";
      driveTruck(truck, righting ? NEUTRAL : command, tuning);
      truck.vehicle.updateVehicle(DT, undefined, TRUCK_GROUPS);
    }
    this.world.step();
    for (const truck of this.trucks) readTruck(truck);
    resolveHits(
      this.world,
      this.trucks,
      this.obstacles,
      this.prev,
      this.combat,
      this.events
    );
    burnTrucks(this.trucks, this.combat.fire, this.events);
    detectLandings(this.prev, this.curr, this.combat.landing, this.events);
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
