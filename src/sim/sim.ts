import RAPIER, { type Collider, type World } from "@dimforge/rapier3d-compat";

import { type ArenaData, createArena } from "./arena";
import { TRUCK_GROUPS } from "./collision-groups";
import { burnTrucks } from "./combat/burn-trucks";
import { type CombatTuning } from "./combat/damage";
import { detectLandings } from "./combat/detect-landings";
import { resolveHits } from "./combat/resolve-hits";
import { DT } from "./constants";
import {
  copyTrails,
  createTrails,
  startPower,
  updatePowers,
} from "./powers/update-powers";
import {
  collectPowerups,
  copyPads,
  createPads,
} from "./powerups/collect-powerups";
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
  power: false,
  flip: false,
};

export interface SimOptions {
  /** The start state of the generator. */
  seed: number;
  arena: ArenaData;
  combat: CombatTuning;
  /** The first truck gets the id 1, the next one gets 2. */
  trucks: readonly TruckSpawn[];
  /** The trucks get no commands before this tick. Without a value, 0. */
  startTick?: number;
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
  private readonly startTick: number;
  private disposed = false;

  /** Loads the WASM of Rapier first. The sim reads the tuning objects in each tick and never changes them. */
  static async create(options: SimOptions): Promise<Sim> {
    await initRapier();
    return new Sim(options);
  }

  private constructor({
    seed,
    arena,
    combat,
    trucks,
    startTick = 0,
  }: SimOptions) {
    this.arena = arena;
    this.startTick = startTick;
    this.combat = combat;
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.world.timestep = DT;
    this.obstacles = createArena(this.world, arena);

    const rng = { seed };
    const pads = createPads(arena, rng);
    this.prev = {
      tick: 0,
      rng: { ...rng },
      trucks: trucks.map((t, i) => createTruckState(i + 1, t, trucks.length)),
      pads: structuredClone(pads),
      trails: createTrails(),
    };
    this.curr = {
      tick: 0,
      rng,
      trucks: trucks.map((t, i) => createTruckState(i + 1, t, trucks.length)),
      pads,
      trails: createTrails(),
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
    copyPads(this.curr.pads, this.prev.pads);
    copyTrails(this.curr.trails, this.prev.trails);
    this.curr.tick += 1;
    this.events.length = 0;
    this.world.gravity.y = GRAVITY * this.arena.gravityScale;

    for (const truck of this.trucks) {
      const { state, tuning } = truck;
      const started = this.curr.tick > this.startTick;
      const active =
        state.hp > 0 &&
        started &&
        state.stunTicks === 0 &&
        state.frozenTicks === 0;
      const command = active ? this.commandOf(state.id, commands) : NEUTRAL;
      startPower(truck, command, this.events);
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
    updatePowers(this.trucks, this.curr.trails, this.combat, this.events);
    burnTrucks(this.trucks, this.combat, this.events);
    detectLandings(this.prev, this.curr, this.combat.landing, this.events);
    collectPowerups(this.curr, this.arena, this.combat.powerups, this.events);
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

  /** The one place where a command reaches a truck. A stunned or frozen truck gets `NEUTRAL` in `step`. */
  private commandOf(
    id: EntityId,
    commands: readonly InputCommand[]
  ): Readonly<InputCommand> {
    for (const command of commands) if (command.entity === id) return command;
    return NEUTRAL;
  }
}
