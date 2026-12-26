import obstacles from "@/data/obstacles.json";

import { type ArenaData } from "../arena";
import { DT } from "../constants";
import { forwardOf, leftOf } from "../math/vec";
import { nextRandom, type RngState } from "../rng";
import { Codec } from "../serialize/game-state";
import {
  type BarrelState,
  type EntityId,
  type InputCommand,
  type SimEvent,
  type SimState,
  type TruckState,
  type Vec3,
} from "../types";

export type Difficulty = "easy" | "normal" | "hard";

export interface DifficultyTuning {
  reactionTicks: number;
  steerNoise: number;
  lead: number;
  boostChance: number;
  humanBias: number;
  /** At most `maxOnHuman` bots target the human at the same time. */
  capOnHuman: boolean;
  /** The chance that a bot looks for a target to push into a trap. It tries again at each target selection. */
  trapPushChance: number;
}

/** How a truck type fights. A type without a style uses only the common rules. */
export interface BotStyle {
  /** Replaces the common power rule. `clearPath`: no wall or obstacle is between the bot and its target. */
  power?: { maxDistance: number; minCos: number; clearPath: boolean };
  /** Uses the power to drive away from an enemy that comes from the side or the rear, if the front is free. */
  escape?: {
    maxDistance: number;
    minClosingSpeed: number;
    /** The enemy is not in front: the cosine of its angle is below this value. */
    maxCos: number;
    /** The free length in front, in m. */
    freeLength: number;
  };
  /** Farther than `minDistance` m, aims `sideDistance` m beside a moving target, to hit its side. */
  flank?: { minDistance: number; minSpeed: number; sideDistance: number };
  /** While its power is active, the bot does not reverse after a hit. It stays near its target. */
  stayClose?: boolean;
}

export interface AiTuning {
  retargetSeconds: number;
  retargetMargin: number;
  weights: { distance: number; hp: number; attacksMe: number; human: number };
  attackMemorySeconds: number;
  maxOnHuman: number;
  steerGain: number;
  lead: { minSpeed: number; maxSeconds: number };
  boost: { maxCosAngle: number; maxDistance: number };
  /** A bot uses its power when a target is nearer than `maxDistance` m and the angle to it is small. */
  power: { maxDistance: number; minCos: number };
  /** These types use their power when any enemy is near and comes nearer, on each side. */
  guard: { types: string[]; maxDistance: number; minClosingSpeed: number };
  /** The same rule as `guard`, with its own values. */
  swing: { types: string[]; maxDistance: number; minClosingSpeed: number };
  /** These types use their power on an enemy in front. While it is active, they aim `sideDistance` m beside the target. */
  pass: {
    types: string[];
    maxDistance: number;
    minCos: number;
    sideDistance: number;
  };
  /** The styles by truck type. */
  styles: Partial<Record<string, BotStyle>>;
  /** A bot drives to a near powerup that it needs, before it attacks again. */
  pickup: {
    /** In m. */
    maxDistance: number;
    /** A bot below this share of its HP wants a repair. */
    hpShare: number;
  };
  /** A bot prefers a target that it can push into a fire pit, a spike wall or a barrel. */
  trapPush: {
    /** The trap is this far behind the target, on the line from the bot, in m. */
    minMeters: number;
    maxMeters: number;
    /** The line can miss the edge of the trap by this distance, in m. */
    missMeters: number;
    /** The points that the target gets. */
    weight: number;
  };
  /** Near its target, a bot reverses when a fire pit is this far ahead: `baseMeters` and more for each m/s. */
  pitBrake: { baseMeters: number; metersPerSpeed: number };
  /** A bot steers around a barrel that is nearer than this to its line, in m. */
  barrelClearance: number;
  ram: {
    distance: number;
    maxSteerStep: number;
    stallSeconds: number;
    /** Below this cosine of the angle to the target, the bot circles it. */
    minCos: number;
  };
  recoverSeconds: number;
  wall: { baseLength: number; lengthPerSpeed: number; margin: number };
  unstick: {
    maxSpeed: number;
    stuckSeconds: number;
    reverseSeconds: number;
    flipAfterTries: number;
  };
  difficulties: Record<Difficulty, DifficultyTuning>;
}

type Mode = "charge" | "recover" | "unstick";

interface BotMemory {
  id: EntityId;
  target: EntityId;
  mode: Mode;
  modeTicks: number;
  stuckTicks: number;
  stallTicks: number;
  unstickTries: number;
  lastAttacker: EntityId;
  attackedTick: number;
  willBoost: boolean;
  /** The bot looks for a target in front of a trap. */
  wantsTrap: boolean;
  /** The current target is in front of a trap, and the bot pushes it there. */
  push: boolean;
  noise: number;
  steer: number;
}

export interface BotsOptions {
  seed: number;
  /** The trucks that can have a bot. A bot does not think while its id is in `humans`. */
  ids: readonly EntityId[];
  /** The ids of the human players at the start. */
  humans: readonly EntityId[];
  difficulty: Difficulty;
  /** The number of trucks in the sim. */
  truckCount: number;
}

/** The values of one truck in one observation. */
const FIELDS = 5;
const COS_30 = 0.8660254;
const SIN_30 = 0.5;
/** The distance between two test points of a path, in m. */
const PATH_STEP = 3;

const ticks = (seconds: number): number => Math.round(seconds / DT);
const clamp = (v: number, min: number, max: number): number =>
  v < min ? min : v > max ? max : v;

/** A rectangle that a bot drives around. */
interface Zone {
  x: number;
  z: number;
  halfWidth: number;
  halfLength: number;
}

/** A truck drives over a lower block, for example a curb. In meters. */
const LOW_BLOCK = 0.3;

/** An arena without this trap. */
const NO_TRAPS: readonly never[] = [];

const BARREL_RADIUS = obstacles.traps.barrel.radius;

const createZones = ({
  blocks,
  crusher,
  pits = [],
}: ArenaData): readonly Zone[] => [
  ...blocks.filter((b) => b.halfHeight * 2 > LOW_BLOCK),
  ...(crusher ? [crusher] : []),
  ...pits.map(({ x, z, radius }) => ({
    x,
    z,
    halfWidth: radius,
    halfLength: radius,
  })),
];

const createMemory = (id: EntityId): BotMemory => ({
  id,
  target: 0,
  mode: "charge",
  modeTicks: 0,
  stuckTicks: 0,
  stallTicks: 0,
  unstickTries: 0,
  lastAttacker: 0,
  attackedTick: -1e9,
  willBoost: false,
  wantsTrap: false,
  push: false,
  noise: 0,
  steer: 0,
});

const createNeutral = (id: EntityId): InputCommand => ({
  tick: 0,
  entity: id,
  throttle: 0,
  steer: 0,
  brake: false,
  handbrake: false,
  boost: false,
  power: false,
  flip: false,
});

const forward: Vec3 = { x: 0, y: 0, z: 0 };
const left: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * The bots. Each bot reads the sim state and writes an `InputCommand`, the same as the keyboard. A bot never calls the
 * physics API. Refer to `docs/game/bot-ai.md`.
 */
// AIDEV-NOTE: The memory, the observations and the generator are not in `SimState`. `save()` and `restore()` keep them.
export class Bots {
  readonly commands: InputCommand[];
  private readonly memories: BotMemory[];
  private readonly rng: RngState;
  private readonly delay: number;
  /** A ring of observations: position x, z, velocity x, z and hp of each truck. */
  private readonly ring: Float64Array;
  private readonly ringSize: number;
  private readonly frame: number;
  private readonly zones: readonly Zone[];
  /** For each truck, a human drives it. The index is the id - 1. */
  private readonly human: boolean[];

  constructor(
    private readonly tuning: AiTuning,
    private readonly arena: ArenaData,
    private readonly options: BotsOptions
  ) {
    const { ids, humans, seed, truckCount, difficulty } = options;
    this.human = Array.from({ length: truckCount }, (_, i) =>
      humans.includes(i + 1)
    );
    this.zones = createZones(arena);
    this.rng = { seed: seed ^ 0x5bd1e995 };
    this.delay = tuning.difficulties[difficulty].reactionTicks;
    this.ringSize = this.delay + 1;
    this.frame = truckCount * FIELDS;
    this.ring = new Float64Array(this.ringSize * this.frame);
    this.memories = ids.map(createMemory);
    this.commands = ids.map(createNeutral);
  }

  /** A human leaves the truck or takes it back. The bot of the truck starts with an empty memory. */
  setHuman(id: EntityId, human: boolean): void {
    if (this.human[id - 1] === human) return;
    this.human[id - 1] = human;
    const index = this.memories.findIndex((m) => m.id === id);
    if (index < 0) return;
    this.memories[index] = createMemory(id);
    Object.assign(this.commands[index], createNeutral(id));
  }

  /** The complete state of the bots as bytes: the memories, the next commands, the observations and the generator. */
  save(): Uint8Array {
    const codec = new Codec(false);
    this.serialize(codec);
    return codec.bytes();
  }

  /** Continues from the bytes of `save()`. The bytes must come from bots with the same options. */
  restore(bytes: Uint8Array): void {
    this.serialize(new Codec(true, bytes));
  }

  private serialize(c: Codec): void {
    this.rng.seed = c.num(this.rng.seed);
    c.length(this.human.length);
    for (let i = 0; i < this.human.length; i++) {
      this.human[i] = c.flag(this.human[i]);
    }
    c.length(this.ring.length);
    for (let i = 0; i < this.ring.length; i++) {
      this.ring[i] = c.num(this.ring[i]);
    }
    c.length(this.memories.length);
    for (let i = 0; i < this.memories.length; i++) {
      const m = this.memories[i];
      m.target = c.num(m.target);
      m.mode = c.text(m.mode);
      m.modeTicks = c.num(m.modeTicks);
      m.stuckTicks = c.num(m.stuckTicks);
      m.stallTicks = c.num(m.stallTicks);
      m.unstickTries = c.num(m.unstickTries);
      m.lastAttacker = c.num(m.lastAttacker);
      m.attackedTick = c.num(m.attackedTick);
      m.willBoost = c.flag(m.willBoost);
      m.wantsTrap = c.flag(m.wantsTrap);
      m.push = c.flag(m.push);
      m.noise = c.num(m.noise);
      m.steer = c.num(m.steer);
      const command = this.commands[i];
      command.tick = c.num(command.tick);
      command.throttle = c.num(command.throttle);
      command.steer = c.num(command.steer);
      command.brake = c.flag(command.brake);
      command.handbrake = c.flag(command.handbrake);
      command.boost = c.flag(command.boost);
      command.power = c.flag(command.power);
      command.flip = c.flag(command.flip);
    }
  }

  /** Call it one time before each `sim.step()`, with the state and the events of the last tick. */
  think(state: Readonly<SimState>, events: readonly SimEvent[]): void {
    this.observe(state);
    for (const event of events) this.remember(event, state);
    // Ascending ids, because `ids` comes in spawn order.
    for (let i = 0; i < this.memories.length; i++) {
      if (this.human[this.memories[i].id - 1]) continue;
      const command = this.commands[i];
      command.tick = state.tick;
      this.drive(this.memories[i], state, command);
      const self = state.trucks[this.memories[i].id - 1];
      const { guard, swing } = this.tuning;
      if (guard.types.includes(self.type)) {
        command.power =
          self.hp > 0 &&
          this.enemyNear(state, self, guard.maxDistance, guard.minClosingSpeed);
      } else if (swing.types.includes(self.type)) {
        command.power =
          self.hp > 0 &&
          this.enemyNear(state, self, swing.maxDistance, swing.minClosingSpeed);
      }
      const escape = this.tuning.styles[self.type]?.escape;
      if (escape && this.mustEscape(state, self, escape)) {
        command.power = true;
        command.throttle = 1;
        this.enter(this.memories[i], "charge");
      }
    }
  }

  private observe(state: Readonly<SimState>): void {
    const base = (state.tick % this.ringSize) * this.frame;
    for (let i = 0; i < state.trucks.length; i++) {
      const t = state.trucks[i];
      const o = base + i * FIELDS;
      this.ring[o] = t.pos.x;
      this.ring[o + 1] = t.pos.z;
      this.ring[o + 2] = t.vel.x;
      this.ring[o + 3] = t.vel.z;
      this.ring[o + 4] = t.hp;
    }
  }

  /** The offset of a truck in the observation of `delay` ticks ago. Before that tick, the oldest observation. */
  private seen(tick: number, index: number): number {
    const old = tick - this.delay < 0 ? 0 : tick - this.delay;
    return (old % this.ringSize) * this.frame + index * FIELDS;
  }

  /**
   * An enemy is nearer than `maxDistance` m and comes nearer with more than `minClosingSpeed` m/s. With `maxCos`, only
   * an enemy that is not in front counts, and `forward` must hold the direction of the bot.
   */
  private enemyNear(
    state: Readonly<SimState>,
    self: Readonly<TruckState>,
    maxDistance: number,
    minClosingSpeed: number,
    maxCos = Infinity
  ): boolean {
    for (let i = 0; i < state.trucks.length; i++) {
      const o = this.seen(state.tick, i);
      if (i === self.id - 1 || this.ring[o + 4] <= 0) continue;
      const dx = this.ring[o] - self.pos.x;
      const dz = this.ring[o + 1] - self.pos.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist === 0 || dist > maxDistance) continue;
      if ((dx * forward.x + dz * forward.z) / dist > maxCos) continue;
      const vx = self.vel.x - this.ring[o + 2];
      const vz = self.vel.z - this.ring[o + 3];
      if ((dx * vx + dz * vz) / dist > minClosingSpeed) return true;
    }
    return false;
  }

  /** The power is ready, the front is free, and an enemy comes from the side or the rear. */
  private mustEscape(
    state: Readonly<SimState>,
    self: Readonly<TruckState>,
    escape: NonNullable<BotStyle["escape"]>
  ): boolean {
    if (self.hp <= 0 || self.powerCooldownTicks > 0) return false;
    if (self.selfRightPhase !== "idle") return false;
    forwardOf(self.rot, forward);
    const { maxDistance, minClosingSpeed, maxCos, freeLength } = escape;
    if (!this.pathIsClear(self.pos, forward.x, forward.z, freeLength)) {
      return false;
    }
    return this.enemyNear(state, self, maxDistance, minClosingSpeed, maxCos);
  }

  /** Tests points on a line against the walls and the static obstacles. `dirX` and `dirZ` have the length 1. */
  private pathIsClear(
    pos: Readonly<Vec3>,
    dirX: number,
    dirZ: number,
    length: number
  ): boolean {
    for (let d = PATH_STEP; d < length; d += PATH_STEP) {
      if (this.blocked(pos, dirX * d, dirZ * d)) return false;
    }
    return !this.blocked(pos, dirX * length, dirZ * length);
  }

  private remember(event: Readonly<SimEvent>, state: Readonly<SimState>): void {
    if (event.t !== "hit" && event.t !== "powerHit") return;
    for (const m of this.memories) {
      // Only the target remembers a hit without a contact.
      if (event.t === "powerHit" && event.b !== m.id) continue;
      const other = event.a === m.id ? event.b : event.b === m.id ? event.a : 0;
      if (other === 0) continue;
      m.lastAttacker = other;
      m.attackedTick = state.tick;
      const self = state.trucks[m.id - 1];
      const stays =
        self.powerTicks > 0 && this.tuning.styles[self.type]?.stayClose;
      if (event.t === "hit" && m.mode === "charge" && !stays) {
        this.enter(m, "recover");
      }
    }
  }

  private enter(m: BotMemory, mode: Mode): void {
    m.mode = mode;
    m.modeTicks = 0;
  }

  private drive(
    m: BotMemory,
    state: Readonly<SimState>,
    out: InputCommand
  ): void {
    const self = state.trucks[m.id - 1];
    out.flip = false;
    out.boost = false;
    out.power = false;
    out.brake = false;
    out.handbrake = false;
    if (self.hp <= 0) {
      out.throttle = 0;
      out.steer = 0;
      return;
    }
    m.modeTicks += 1;
    const { unstick, recoverSeconds } = this.tuning;

    if (self.selfRightPhase !== "idle") {
      // AIDEV-NOTE: Upside down. The flip waits for its cooldown, and the self-right of the sim also helps.
      out.flip = self.selfRightPhase === "lying";
      out.throttle = 0;
      out.steer = 0;
      return;
    }

    if (m.mode === "recover") {
      out.throttle = -1;
      out.steer = -m.steer;
      if (m.modeTicks >= ticks(recoverSeconds)) this.enter(m, "charge");
      return;
    }

    if (m.mode === "unstick") {
      out.throttle = -1;
      out.steer = -m.steer;
      if (m.modeTicks >= ticks(unstick.reverseSeconds)) {
        this.enter(m, "charge");
        m.stuckTicks = 0;
      }
      return;
    }

    if (Math.abs(self.speed) < unstick.maxSpeed) m.stuckTicks += 1;
    else {
      m.stuckTicks = 0;
      m.unstickTries = 0;
    }
    if (m.stuckTicks >= ticks(unstick.stuckSeconds)) {
      m.unstickTries += 1;
      m.stuckTicks = 0;
      out.flip = m.unstickTries >= unstick.flipAfterTries;
      this.enter(m, "unstick");
      return;
    }

    this.charge(m, state, self, out);
  }

  private charge(
    m: BotMemory,
    state: Readonly<SimState>,
    self: Readonly<TruckState>,
    out: InputCommand
  ): void {
    const { tuning } = this;
    const difficulty = tuning.difficulties[this.options.difficulty];
    if (state.tick % ticks(tuning.retargetSeconds) === m.id % 2) {
      m.wantsTrap = nextRandom(this.rng) < difficulty.trapPushChance;
      this.selectTarget(m, state, self);
      m.push = m.target > 0 && this.canPush(m, state, self, m.target);
      m.noise = (nextRandom(this.rng) * 2 - 1) * difficulty.steerNoise;
      m.willBoost = nextRandom(this.rng) < difficulty.boostChance;
    }
    out.throttle = 1;
    const pad = this.wantedPad(state, self);
    if (pad >= 0) {
      const { x, z } = this.arena.pads[pad];
      m.push = false;
      out.steer = this.avoidBarrels(
        state.barrels,
        self,
        this.avoidWalls(self, this.steerTo(self, x, z)),
        Infinity
      );
      m.steer = out.steer;
      return;
    }
    if (m.target === 0) {
      out.steer = this.avoidBarrels(
        state.barrels,
        self,
        this.avoidWalls(self, 0),
        Infinity
      );
      m.steer = out.steer;
      return;
    }

    const o = this.seen(state.tick, m.target - 1);
    const dx0 = this.ring[o] - self.pos.x;
    const dz0 = this.ring[o + 1] - self.pos.z;
    const dist = Math.sqrt(dx0 * dx0 + dz0 * dz0);
    const speed =
      Math.abs(self.speed) < tuning.lead.minSpeed
        ? tuning.lead.minSpeed
        : Math.abs(self.speed);
    const lead =
      Math.min(dist / speed, tuning.lead.maxSeconds) * difficulty.lead;
    let dx = dx0 + this.ring[o + 2] * lead;
    let dz = dz0 + this.ring[o + 3] * lead;
    const style = tuning.styles[self.type];
    const flank = style?.flank;
    if (flank && !m.push && dist > flank.minDistance) {
      const vx = this.ring[o + 2];
      const vz = this.ring[o + 3];
      const v = Math.sqrt(vx * vx + vz * vz);
      if (v > flank.minSpeed) {
        // The side of the target that is nearer to the bot.
        const near = dx0 * -vz + dz0 * vx > 0 ? -1 : 1;
        dx += (-vz / v) * near * flank.sideDistance;
        dz += (vx / v) * near * flank.sideDistance;
      }
    }
    let len = Math.sqrt(dx * dx + dz * dz) || 1;

    forwardOf(self.rot, forward);
    leftOf(self.rot, left);
    const passes = tuning.pass.types.includes(self.type);
    const passing = passes && self.powerTicks > 0;
    if (passing) {
      const offset = this.passSide(self, dx, dz, len);
      const px = (-dz / len) * offset;
      const pz = (dx / len) * offset;
      dx += px;
      dz += pz;
      len = Math.sqrt(dx * dx + dz * dz) || 1;
    }
    const cos = (dx * forward.x + dz * forward.z) / len;
    const side = (dx * left.x + dz * left.z) / len;
    // A positive steer turns to the right, and the left axis is +X of the truck.
    let steer = cos < 0 ? (side >= 0 ? -1 : 1) : -side * tuning.steerGain;
    steer = clamp(steer + m.noise, -1, 1);

    const { wall } = tuning;
    const probe = wall.baseLength + Math.abs(self.speed) * wall.lengthPerSpeed;
    if (
      cos < 0 &&
      this.blocked(self.pos, forward.x * probe, forward.z * probe)
    ) {
      // AIDEV-NOTE: The target is behind and a wall is ahead. A forward turn climbs the wall, so turn in reverse.
      out.throttle = -1;
      out.steer = side >= 0 ? 1 : -1;
      m.steer = -out.steer;
      return;
    }

    if (dist < tuning.ram.distance) {
      // A bot that pushes its target without speed, or circles it, backs off for a new run.
      const slow = Math.abs(self.speed) < tuning.unstick.maxSpeed;
      // A truck that passes its target has it beside, and that is not a stall.
      if (slow || (!passing && cos < tuning.ram.minCos)) m.stallTicks += 1;
      else m.stallTicks = 0;
      if (m.stallTicks >= ticks(tuning.ram.stallSeconds)) {
        m.stallTicks = 0;
        this.enter(m, "recover");
      }
      if (this.mustBrake(self)) this.enter(m, "recover");
      const step = tuning.ram.maxSteerStep;
      steer = clamp(steer, m.steer - step, m.steer + step);
    } else {
      // The trap behind the target must not turn the bot away.
      steer = this.avoidWalls(self, steer, m.push ? dist : Infinity);
    }
    steer = this.avoidBarrels(state.barrels, self, steer, dist);
    out.steer = steer;
    m.steer = steer;
    const { maxDistance, minCos } = passes
      ? tuning.pass
      : (style?.power ?? tuning.power);
    out.power =
      dist < maxDistance &&
      cos > minCos &&
      (!style?.power?.clearPath ||
        this.pathIsClear(self.pos, dx0 / (dist || 1), dz0 / (dist || 1), dist));
    out.boost =
      m.willBoost &&
      cos > tuning.boost.maxCosAngle &&
      dist < tuning.boost.maxDistance;
  }

  /** The signed distance beside the target, to the side with more free space. If both are free, less steer wins. */
  private passSide(
    self: Readonly<TruckState>,
    dx: number,
    dz: number,
    len: number
  ): number {
    const { sideDistance } = this.tuning.pass;
    const px = (-dz / len) * sideDistance;
    const pz = (dx / len) * sideDistance;
    const plus = this.blocked(self.pos, dx + px, dz + pz);
    const minus = this.blocked(self.pos, dx - px, dz - pz);
    if (plus !== minus) return plus ? -sideDistance : sideDistance;
    return px * forward.x + pz * forward.z >= 0 ? sideDistance : -sideDistance;
  }

  /** The index of the nearest full pad on the floor with a powerup that the bot needs, or -1. */
  private wantedPad(
    state: Readonly<SimState>,
    self: Readonly<TruckState>
  ): number {
    const { maxDistance, hpShare } = this.tuning.pickup;
    let best = -1;
    let bestSq = maxDistance * maxDistance;
    for (let i = 0; i < state.pads.length; i++) {
      const { kind, respawnTicks } = state.pads[i];
      // A bot does not aim its jumps, so it takes a powerup in the air only by chance.
      if (respawnTicks > 0 || this.arena.pads[i].y !== undefined) continue;
      if (kind === "repair" && self.hp > self.maxHp * hpShare) continue;
      const dx = this.arena.pads[i].x - self.pos.x;
      const dz = this.arena.pads[i].z - self.pos.z;
      const sq = dx * dx + dz * dz;
      if (sq < bestSq) {
        best = i;
        bestSq = sq;
      }
    }
    return best;
  }

  /** The steer to a point. A point behind the truck gets a full turn. */
  private steerTo(self: Readonly<TruckState>, x: number, z: number): number {
    const dx = x - self.pos.x;
    const dz = z - self.pos.z;
    const len = Math.sqrt(dx * dx + dz * dz) || 1;
    forwardOf(self.rot, forward);
    leftOf(self.rot, left);
    const cos = (dx * forward.x + dz * forward.z) / len;
    const side = (dx * left.x + dz * left.z) / len;
    if (cos < 0) return side >= 0 ? -1 : 1;
    return clamp(-side * this.tuning.steerGain, -1, 1);
  }

  private selectTarget(
    m: BotMemory,
    state: Readonly<SimState>,
    self: Readonly<TruckState>
  ): void {
    const { weights, attackMemorySeconds, maxOnHuman, retargetMargin } =
      this.tuning;
    const difficulty = this.tuning.difficulties[this.options.difficulty];
    const recent = state.tick - m.attackedTick < ticks(attackMemorySeconds);

    let best = 0;
    let bestScore = -Infinity;
    let currentScore = -Infinity;
    for (let i = 0; i < state.trucks.length; i++) {
      const id = i + 1;
      const o = this.seen(state.tick, i);
      const hp = this.ring[o + 4];
      if (id === m.id || hp <= 0) continue;
      const human = this.human[i];
      const full =
        human && difficulty.capOnHuman && this.botsOn(id, m) >= maxOnHuman;
      if (full && m.target !== id) continue;
      const dx = this.ring[o] - self.pos.x;
      const dz = this.ring[o + 1] - self.pos.z;
      const dist = Math.sqrt(dx * dx + dz * dz) || 1;
      const truck = state.trucks[i];
      let score = weights.distance / dist;
      score += weights.hp * (1 - hp / truck.maxHp);
      if (recent && m.lastAttacker === id) score += weights.attacksMe;
      if (human) score += weights.human * difficulty.humanBias;
      if (this.canPush(m, state, self, id)) {
        score += this.tuning.trapPush.weight;
      }
      if (id === m.target) currentScore = score;
      if (score > bestScore) {
        bestScore = score;
        best = id;
      }
    }
    const keep =
      currentScore > -Infinity &&
      bestScore <= currentScore + Math.abs(currentScore) * retargetMargin;
    m.target = keep ? m.target : best;
  }

  /** The number of the other bots that have the truck `id` as their target. */
  private botsOn(id: EntityId, self: Readonly<BotMemory>): number {
    let count = 0;
    for (const other of this.memories) {
      if (other !== self && other.target === id) count += 1;
    }
    return count;
  }

  /** A trap is behind the truck `id`, on the line from the bot. Only one bot at a time does this to a human. */
  private canPush(
    m: Readonly<BotMemory>,
    state: Readonly<SimState>,
    self: Readonly<TruckState>,
    id: EntityId
  ): boolean {
    if (!m.wantsTrap) return false;
    if (this.human[id - 1]) {
      for (const other of this.memories) {
        if (other !== m && other.push && other.target === id) return false;
      }
    }
    const o = this.seen(state.tick, id - 1);
    const x = this.ring[o];
    const z = this.ring[o + 1];
    const dx = x - self.pos.x;
    const dz = z - self.pos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist === 0) return false;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const { minMeters, maxMeters, missMeters } = this.tuning.trapPush;

    const { pits = NO_TRAPS, spikes = NO_TRAPS } = this.arena;
    for (const pit of pits) {
      const miss = pit.radius + missMeters;
      if (this.isBehind(pit.x - x, pit.z - z, dirX, dirZ, miss)) return true;
    }
    for (const { phase, pos } of state.barrels) {
      if (phase !== "idle") continue;
      const miss = BARREL_RADIUS + missMeters;
      if (this.isBehind(pos.x - x, pos.z - z, dirX, dirZ, miss)) return true;
    }
    for (const wall of spikes) {
      // The speed into the wall gives the damage, so a line along the wall does not count.
      const into = -(dirX * wall.normalX + dirZ * wall.normalZ);
      if (into < SIN_30) continue;
      const gap = (x - wall.x) * wall.normalX + (z - wall.z) * wall.normalZ;
      const along = gap / into;
      if (along < minMeters || along > maxMeters) continue;
      const hitX = x + dirX * along - wall.x;
      const hitZ = z + dirZ * along - wall.z;
      const offset = Math.abs(hitX * wall.normalZ - hitZ * wall.normalX);
      if (offset <= wall.width / 2) return true;
    }
    return false;
  }

  /** `dx` and `dz` go from the target to the trap. */
  private isBehind(
    dx: number,
    dz: number,
    dirX: number,
    dirZ: number,
    miss: number
  ): boolean {
    const { minMeters, maxMeters } = this.tuning.trapPush;
    const along = dx * dirX + dz * dirZ;
    if (along < minMeters || along > maxMeters) return false;
    return Math.abs(dx * dirZ - dz * dirX) <= miss;
  }

  /** A fire pit is directly ahead. `forward` must hold the direction of the bot. */
  private mustBrake(self: Readonly<TruckState>): boolean {
    const { pits = NO_TRAPS } = this.arena;
    if (self.speed <= 0) return false;
    const { baseMeters, metersPerSpeed } = this.tuning.pitBrake;
    const length = baseMeters + self.speed * metersPerSpeed;
    for (const { x, z, radius } of pits) {
      const dx = x - self.pos.x;
      const dz = z - self.pos.z;
      // A bot that is in the fire drives out.
      if (dx * dx + dz * dz < radius * radius) continue;
      const aheadX = dx - forward.x * length;
      const aheadZ = dz - forward.z * length;
      if (aheadX * aheadX + aheadZ * aheadZ < radius * radius) return true;
    }
    return false;
  }

  /**
   * Steers around the barrels in front that are nearer than `maxAhead` m. A barrel behind the target does not count.
   * AIDEV-NOTE: It uses the mean side of all barrels on the line. With only the nearest one, a bot changes its side
   * between the two barrels of a pair and hits one of them.
   */
  private avoidBarrels(
    barrels: readonly Readonly<BarrelState>[],
    self: Readonly<TruckState>,
    steer: number,
    maxAhead: number
  ): number {
    if (barrels.length === 0) return steer;
    const { wall, barrelClearance } = this.tuning;
    const probe = wall.baseLength + Math.abs(self.speed) * wall.lengthPerSpeed;
    const limit = probe < maxAhead ? probe : maxAhead;
    forwardOf(self.rot, forward);
    leftOf(self.rot, left);
    let sides = 0;
    let found = false;
    for (const { phase, pos } of barrels) {
      if (phase === "gone") continue;
      const dx = pos.x - self.pos.x;
      const dz = pos.z - self.pos.z;
      const ahead = dx * forward.x + dz * forward.z;
      if (ahead <= 0 || ahead > limit) continue;
      const side = dx * left.x + dz * left.z;
      if (Math.abs(side) > BARREL_RADIUS + barrelClearance) continue;
      sides += side;
      found = true;
    }
    if (!found) return steer;
    return sides >= 0 ? 1 : -1;
  }

  /** Three probes, forward and ±30°, against the walls and the static obstacles of the arena data. */
  private avoidWalls(
    self: Readonly<TruckState>,
    steer: number,
    maxLength = Infinity
  ): number {
    const { wall } = this.tuning;
    forwardOf(self.rot, forward);
    leftOf(self.rot, left);
    const probe = wall.baseLength + Math.abs(self.speed) * wall.lengthPerSpeed;
    const length = probe < maxLength ? probe : maxLength;
    const fx = forward.x * COS_30;
    const fz = forward.z * COS_30;
    const lx = left.x * SIN_30;
    const lz = left.z * SIN_30;
    const ahead = this.blocked(
      self.pos,
      forward.x * length,
      forward.z * length
    );
    const toLeft = this.blocked(
      self.pos,
      (fx + lx) * length,
      (fz + lz) * length
    );
    const toRight = this.blocked(
      self.pos,
      (fx - lx) * length,
      (fz - lz) * length
    );
    if (toLeft && !toRight) return 1;
    if (toRight && !toLeft) return -1;
    if (ahead) return steer >= 0 ? 1 : -1;
    return steer;
  }

  private blocked(pos: Readonly<Vec3>, dx: number, dz: number): boolean {
    const x = pos.x + dx;
    const z = pos.z + dz;
    const margin = this.tuning.wall.margin;
    const { round } = this.arena;
    if (round) {
      // AIDEV-NOTE: A bot stays off the bank. It is a ramp, and a truck that climbs it can flip.
      const limit = round.radius - round.bankWidth - margin;
      if (x * x + z * z > limit * limit) return true;
    } else {
      const { halfSize, halfLength = halfSize } = this.arena;
      const limitX = halfSize - margin;
      const limitZ = halfLength - margin;
      if (x > limitX || x < -limitX || z > limitZ || z < -limitZ) return true;
    }
    for (const b of this.zones) {
      // AIDEV-NOTE: A bot on a deck or in the crusher drives out. If its own zone counted, it would only circle.
      const inside =
        Math.abs(pos.x - b.x) < b.halfWidth &&
        Math.abs(pos.z - b.z) < b.halfLength;
      if (
        !inside &&
        Math.abs(x - b.x) < b.halfWidth + margin &&
        Math.abs(z - b.z) < b.halfLength + margin
      ) {
        return true;
      }
    }
    return false;
  }
}
