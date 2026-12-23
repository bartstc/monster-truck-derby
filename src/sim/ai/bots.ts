import { type ArenaData } from "../arena";
import { DT } from "../constants";
import { forwardOf, leftOf } from "../math/vec";
import { nextRandom, type RngState } from "../rng";
import {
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
  /** These types use their power when an enemy is nearer than `maxDistance` m, on any side. */
  swing: { types: string[]; maxDistance: number };
  /** These types use their power on an enemy in front. While it is active, they aim `sideDistance` m beside the target. */
  pass: {
    types: string[];
    maxDistance: number;
    minCos: number;
    sideDistance: number;
  };
  /** A bot drives to a near powerup that it needs, before it attacks again. */
  pickup: {
    /** In m. */
    maxDistance: number;
    /** A bot below this share of its HP wants a repair. */
    hpShare: number;
    /** A bot below this nitro wants a boost. */
    boostShare: number;
  };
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
  noise: number;
  steer: number;
}

export interface BotsOptions {
  seed: number;
  ids: readonly EntityId[];
  /** The id of the human player, or 0. */
  humanId: EntityId;
  difficulty: Difficulty;
  /** The number of trucks in the sim. */
  truckCount: number;
}

/** The values of one truck in one observation. */
const FIELDS = 5;
const COS_30 = 0.8660254;
const SIN_30 = 0.5;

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

const createZones = ({ blocks, crusher }: ArenaData): readonly Zone[] => [
  ...blocks.filter((b) => b.halfHeight * 2 > LOW_BLOCK),
  ...(crusher ? [crusher] : []),
];

const forward: Vec3 = { x: 0, y: 0, z: 0 };
const left: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * The bots. Each bot reads the sim state and writes an `InputCommand`, the same as the keyboard. A bot never calls the
 * physics API. Refer to `docs/game/bot-ai.md`.
 */
// AIDEV-TODO: The memory, the observations and the generator are not in `SimState`. Phase 6 serializes them.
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

  constructor(
    private readonly tuning: AiTuning,
    private readonly arena: ArenaData,
    private readonly options: BotsOptions
  ) {
    const { ids, seed, truckCount, difficulty } = options;
    this.zones = createZones(arena);
    this.rng = { seed: seed ^ 0x5bd1e995 };
    this.delay = tuning.difficulties[difficulty].reactionTicks;
    this.ringSize = this.delay + 1;
    this.frame = truckCount * FIELDS;
    this.ring = new Float64Array(this.ringSize * this.frame);
    this.memories = ids.map((id) => ({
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
      noise: 0,
      steer: 0,
    }));
    this.commands = ids.map((id) => ({
      tick: 0,
      entity: id,
      throttle: 0,
      steer: 0,
      brake: false,
      handbrake: false,
      boost: false,
      power: false,
      flip: false,
    }));
  }

  /** Call it one time before each `sim.step()`, with the state and the events of the last tick. */
  think(state: Readonly<SimState>, events: readonly SimEvent[]): void {
    this.observe(state);
    for (const event of events) this.remember(event, state.tick);
    // Ascending ids, because `ids` comes in spawn order.
    for (let i = 0; i < this.memories.length; i++) {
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
          this.enemyNear(state, self, swing.maxDistance, -Infinity);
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

  /** An enemy is nearer than `maxDistance` m and comes nearer with more than `minClosingSpeed` m/s. */
  private enemyNear(
    state: Readonly<SimState>,
    self: Readonly<TruckState>,
    maxDistance: number,
    minClosingSpeed: number
  ): boolean {
    for (let i = 0; i < state.trucks.length; i++) {
      const o = this.seen(state.tick, i);
      if (i === self.id - 1 || this.ring[o + 4] <= 0) continue;
      const dx = this.ring[o] - self.pos.x;
      const dz = this.ring[o + 1] - self.pos.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist === 0 || dist > maxDistance) continue;
      const vx = self.vel.x - this.ring[o + 2];
      const vz = self.vel.z - this.ring[o + 3];
      if ((dx * vx + dz * vz) / dist > minClosingSpeed) return true;
    }
    return false;
  }

  private remember(event: Readonly<SimEvent>, tick: number): void {
    if (event.t !== "hit" && event.t !== "powerHit") return;
    for (const m of this.memories) {
      // Only the target remembers a hit without a contact.
      if (event.t === "powerHit" && event.b !== m.id) continue;
      const other = event.a === m.id ? event.b : event.b === m.id ? event.a : 0;
      if (other === 0) continue;
      m.lastAttacker = other;
      m.attackedTick = tick;
      if (event.t === "hit" && m.mode === "charge") this.enter(m, "recover");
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
      this.selectTarget(m, state, self);
      m.noise = (nextRandom(this.rng) * 2 - 1) * difficulty.steerNoise;
      m.willBoost = nextRandom(this.rng) < difficulty.boostChance;
    }
    out.throttle = 1;
    const pad = this.wantedPad(state, self);
    if (pad >= 0) {
      const { x, z } = this.arena.pads[pad];
      out.steer = this.avoidWalls(self, this.steerTo(self, x, z));
      m.steer = out.steer;
      return;
    }
    if (m.target === 0) {
      out.steer = this.avoidWalls(self, 0);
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
      const step = tuning.ram.maxSteerStep;
      steer = clamp(steer, m.steer - step, m.steer + step);
    } else {
      steer = this.avoidWalls(self, steer);
    }
    out.steer = steer;
    m.steer = steer;
    const { maxDistance, minCos } = passes ? tuning.pass : tuning.power;
    out.power = dist < maxDistance && cos > minCos;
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

  /** The index of the nearest full pad with a powerup that the bot needs, or -1. */
  private wantedPad(
    state: Readonly<SimState>,
    self: Readonly<TruckState>
  ): number {
    const { maxDistance, hpShare, boostShare } = this.tuning.pickup;
    let best = -1;
    let bestSq = maxDistance * maxDistance;
    for (let i = 0; i < state.pads.length; i++) {
      const { kind, respawnTicks } = state.pads[i];
      if (respawnTicks > 0) continue;
      if (kind === "repair" && self.hp > self.maxHp * hpShare) continue;
      if (kind === "boost" && self.boostMeter > boostShare) continue;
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
    const { humanId } = this.options;
    let onHuman = 0;
    for (const other of this.memories) {
      if (other !== m && other.target === humanId) onHuman += 1;
    }
    const humanFull = difficulty.capOnHuman && onHuman >= maxOnHuman;
    const recent = state.tick - m.attackedTick < ticks(attackMemorySeconds);

    let best = 0;
    let bestScore = -Infinity;
    let currentScore = -Infinity;
    for (let i = 0; i < state.trucks.length; i++) {
      const id = i + 1;
      const o = this.seen(state.tick, i);
      const hp = this.ring[o + 4];
      if (id === m.id || hp <= 0) continue;
      if (id === humanId && humanFull && m.target !== humanId) continue;
      const dx = this.ring[o] - self.pos.x;
      const dz = this.ring[o + 1] - self.pos.z;
      const dist = Math.sqrt(dx * dx + dz * dz) || 1;
      const truck = state.trucks[i];
      let score = weights.distance / dist;
      score += weights.hp * (1 - hp / truck.maxHp);
      if (recent && m.lastAttacker === id) score += weights.attacksMe;
      if (id === humanId) score += weights.human * difficulty.humanBias;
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

  /** Three probes, forward and ±30°, against the walls and the static obstacles of the arena data. */
  private avoidWalls(self: Readonly<TruckState>, steer: number): number {
    const { wall } = this.tuning;
    forwardOf(self.rot, forward);
    leftOf(self.rot, left);
    const length = wall.baseLength + Math.abs(self.speed) * wall.lengthPerSpeed;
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
