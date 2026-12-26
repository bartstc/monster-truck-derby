import RAPIER, {
  type Collider,
  type World,
} from "@dimforge/rapier3d-deterministic-compat";

import { type ArenaData, createArena } from "./arena";
import { WHEEL_RAY_GROUPS } from "./collision-groups";
import { burnTrucks } from "./combat/burn-trucks";
import { type CombatTuning } from "./combat/damage";
import { detectLandings } from "./combat/detect-landings";
import { resolveHits } from "./combat/resolve-hits";
import { DT } from "./constants";
import {
  type Barrel,
  copyBarrels,
  createBarrel,
  createBarrelStates,
  updateBarrels,
} from "./obstacles/barrels";
import { updateCrusher } from "./obstacles/crusher";
import {
  copyMovables,
  createMovable,
  createMovableStates,
  type Movable,
  updateMovables,
} from "./obstacles/movables";
import { updateMovers } from "./obstacles/movers";
import { updateTraps } from "./obstacles/traps";
import { driveBlades } from "./powers/blades";
import { driveFullSend } from "./powers/full-send";
import { activePlow, drivePlow } from "./powers/plow";
import { driveSpikes } from "./powers/spikes";
import { driveSting } from "./powers/sting";
import {
  copyTrails,
  createTrails,
  startPower,
  updatePowers,
} from "./powers/update-powers";
import { driveWreckingBall } from "./powers/wrecking-ball";
import {
  collectPowerups,
  copyPads,
  createPads,
} from "./powerups/collect-powerups";
import { initRapier } from "./rapier";
import {
  deserializeGameState,
  serializeGameState,
} from "./serialize/game-state";
import { hashBytes } from "./serialize/hash-bytes";
import { fromInt8, toInt8 } from "./serialize/quantize";
import { type InputCommand, type SimEvent, type SimState } from "./types";
import { applyAssists } from "./vehicle/assists";
import { driveTruck } from "./vehicle/drive";
import {
  copyTruckState,
  createTruck,
  createTruckState,
  createVehicle,
  readTruck,
  type Truck,
  type TruckSpawn,
  WHEEL_COUNT,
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
  private world: World;
  private trucks: readonly Truck[];
  private readonly arena: ArenaData;
  private readonly combat: CombatTuning;
  /** The walls, the ramps and the blocks. */
  private obstacles: readonly Collider[];
  private movables: readonly Movable[];
  private barrels: readonly Barrel[];
  private readonly startTick: number;
  private disposed = false;

  private readonly scratch: InputCommand = { ...NEUTRAL };

  /**
   * Loads the WASM of Rapier first. The sim reads the tuning objects in each tick and never changes them.
   * With `saved` (from `save()`), the sim continues that match. `options` must be the options of the saved match.
   */
  static async create(options: SimOptions, saved?: Uint8Array): Promise<Sim> {
    await initRapier();
    const sim = new Sim(options);
    if (saved) sim.restore(saved);
    return sim;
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
    const pads = createPads(arena);
    this.prev = {
      tick: 0,
      rng: { ...rng },
      trucks: trucks.map((t, i) => createTruckState(i + 1, t, trucks.length)),
      pads: structuredClone(pads),
      trails: createTrails(),
      movables: createMovableStates(arena),
      barrels: createBarrelStates(arena, trucks.length),
    };
    this.curr = {
      tick: 0,
      rng,
      trucks: trucks.map((t, i) => createTruckState(i + 1, t, trucks.length)),
      pads,
      trails: createTrails(),
      movables: createMovableStates(arena),
      barrels: createBarrelStates(arena, trucks.length),
    };
    this.trucks = trucks.map(({ tuning }, i) =>
      createTruck(this.world, this.curr.trucks[i], tuning, !!arena.round)
    );
    this.movables = this.curr.movables.map((state) =>
      createMovable(this.world, state)
    );
    this.barrels = this.curr.barrels.map((state) =>
      createBarrel(this.world, state)
    );
  }

  /** Advances the sim by one tick of `DT` seconds. Nothing else can change the sim. */
  step(commands: readonly InputCommand[]): void {
    this.copyToPrev();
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
      const command = active ? this.commandOf(truck, commands) : NEUTRAL;
      startPower(truck, command, this.events);
      driveFullSend(truck, this.events);
      driveSting(truck, this.events);
      driveSpikes(truck, this.trucks, this.events);
      drivePlow(truck, this.events);
      driveWreckingBall(
        truck,
        this.trucks,
        this.combat.powerups.shieldDamageShare,
        this.events
      );
      driveBlades(
        truck,
        this.trucks,
        this.combat.powerups.shieldDamageShare,
        this.events
      );
      // A wreck gets no help, so it also stays on its roof.
      if (state.hp > 0) applyAssists(truck, command, tuning);
      const righting = state.selfRightPhase === "righting";
      driveTruck(truck, righting ? NEUTRAL : command, tuning);
      truck.vehicle.updateVehicle(DT, undefined, WHEEL_RAY_GROUPS);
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
    updateMovables(
      this.world,
      this.movables,
      this.trucks,
      this.prev,
      this.combat,
      this.events
    );
    if (this.arena.crusher) {
      updateCrusher(
        this.curr.tick,
        this.arena.crusher,
        this.trucks,
        this.movables,
        this.combat.powerups.shieldDamageShare,
        this.events
      );
    }
    updateTraps(
      this.arena,
      this.trucks,
      this.prev,
      this.combat.powerups.shieldDamageShare,
      this.events
    );
    updateBarrels(
      this.world,
      this.barrels,
      this.trucks,
      this.movables,
      this.prev,
      this.combat.powerups.shieldDamageShare,
      this.events
    );
    updateMovers(
      this.curr.tick,
      this.arena,
      this.trucks,
      this.movables,
      this.barrels,
      this.prev,
      this.combat.powerups.shieldDamageShare,
      this.events
    );
    updatePowers(
      this.trucks,
      this.prev,
      this.curr.trails,
      this.combat,
      this.events
    );
    burnTrucks(this.trucks, this.combat, this.events);
    detectLandings(this.prev, this.curr, this.combat.landing, this.events);
    collectPowerups(this.curr, this.arena, this.combat.powerups, this.events);
  }

  /** The lines of all colliders, for the debug tools. */
  debugLines(): { vertices: Float32Array; colors: Float32Array } {
    return this.world.debugRender();
  }

  /**
   * The physics world, the match state and the wheel turns as bytes. A restored match continues exactly.
   * AIDEV-NOTE: The wheel turns are the last `spinBytes`. They are only for the picture, and a restore changes their
   * rounding, so a hash must not include them (`hashOf`).
   */
  save(): Uint8Array {
    const world = this.world.takeSnapshot();
    const game = serializeGameState(this.curr);
    const spinStart = 4 + world.length + game.length;
    const out = new Uint8Array(spinStart + this.spinBytes);
    const view = new DataView(out.buffer);
    view.setUint32(0, world.length);
    out.set(world, 4);
    out.set(game, 4 + world.length);
    let at = spinStart;
    for (const { wheels } of this.curr.trucks) {
      for (const { spinRad } of wheels) {
        view.setFloat64(at, spinRad);
        at += 8;
      }
    }
    return out;
  }

  /** A hash of the bytes from `save()`, without the wheel turns. Two browsers compare it. */
  hashOf(saved: Uint8Array): number {
    return hashBytes(saved.subarray(0, saved.length - this.spinBytes));
  }

  private get spinBytes(): number {
    return this.trucks.length * WHEEL_COUNT * 8;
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

  /**
   * The one place where a command reaches a truck. A stunned or frozen truck gets `NEUTRAL` in `step`.
   * The axes go through int8 first, so that a replay and a server see the same values (multiplayer.md, rule 4).
   */
  private commandOf(
    truck: Truck,
    commands: readonly InputCommand[]
  ): Readonly<InputCommand> {
    for (const command of commands) {
      if (command.entity !== truck.state.id) continue;
      Object.assign(this.scratch, command);
      this.scratch.throttle = fromInt8(toInt8(command.throttle));
      this.scratch.steer = fromInt8(toInt8(command.steer));
      const plow = activePlow(truck);
      if (plow) {
        // Plow has its own force and top speed, so a boost in this time would only waste the meter.
        this.scratch.steer *= plow.steerShare;
        this.scratch.boost = false;
      }
      return this.scratch;
    }
    return NEUTRAL;
  }

  private copyToPrev(): void {
    this.prev.tick = this.curr.tick;
    this.prev.rng.seed = this.curr.rng.seed;
    for (let i = 0; i < this.trucks.length; i++) {
      copyTruckState(this.curr.trucks[i], this.prev.trucks[i]);
    }
    copyPads(this.curr.pads, this.prev.pads);
    copyTrails(this.curr.trails, this.prev.trails);
    copyMovables(this.curr.movables, this.prev.movables);
    copyBarrels(this.curr.barrels, this.prev.barrels);
  }

  /**
   * Continues from the bytes of `save()`. The bytes must come from a sim with the same `SimOptions`. The world is a new
   * one, so the vehicle controllers are new too.
   */
  restore(saved: Uint8Array): void {
    const view = new DataView(saved.buffer, saved.byteOffset, saved.length);
    const worldLength = view.getUint32(0);
    const spinStart = saved.length - this.spinBytes;
    const restored = RAPIER.World.restoreSnapshot(
      saved.subarray(4, 4 + worldLength)
    );
    // The bodies and colliders keep their handles, because the new sim made them in the same order.
    this.obstacles = this.obstacles.map((c) => restored.getCollider(c.handle));
    this.trucks = this.trucks.map(({ tuning, body, state }, i) => {
      const restoredBody = restored.getRigidBody(body.handle);
      return {
        tuning,
        body: restoredBody,
        vehicle: createVehicle(restored, restoredBody, tuning),
        state,
        spinOffsets: state.wheels.map((_, wheel) =>
          view.getFloat64(spinStart + (i * WHEEL_COUNT + wheel) * 8)
        ),
      };
    });
    this.movables = this.movables.map(({ tuning, body, state }) => ({
      tuning,
      body: restored.getRigidBody(body.handle),
      state,
    }));
    this.barrels = this.barrels.map(({ body, state }) => ({
      body: restored.getRigidBody(body.handle),
      state,
    }));
    this.world.free();
    this.world = restored;
    deserializeGameState(saved.subarray(4 + worldLength, spinStart), this.curr);
    for (const { state, spinOffsets } of this.trucks) {
      state.wheels.forEach((wheel, i) => (wheel.spinRad = spinOffsets[i]));
    }
    this.events.length = 0;
    this.copyToPrev();
  }
}
