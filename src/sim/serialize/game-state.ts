import {
  type BarrelState,
  type MovableState,
  type PadState,
  type SimState,
  type TrailState,
  type TruckState,
} from "../types";

/** Increase it when the layout changes. An old file then fails at once. */
export const GAME_STATE_VERSION = 7;

/**
 * One class reads and writes. Each field goes through `num`, `flag` or `text` in one fixed order, so the writer and the
 * reader cannot differ. When it writes, the methods return the value. When it reads, they return the stored value.
 * AIDEV-NOTE: Each number is a float64. The format is simple, not compact. A compact format can come with Phase 8.
 */
class Codec {
  private view: DataView;
  private offset = 0;

  constructor(
    private readonly reading: boolean,
    bytes?: Uint8Array
  ) {
    this.view = bytes
      ? new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      : new DataView(new ArrayBuffer(4096));
  }

  bytes(): Uint8Array {
    return new Uint8Array(this.view.buffer, 0, this.offset);
  }

  num(value: number): number {
    this.reserve(8);
    if (this.reading) value = this.view.getFloat64(this.offset);
    else this.view.setFloat64(this.offset, value);
    this.offset += 8;
    return value;
  }

  flag(value: boolean): boolean {
    return this.num(value ? 1 : 0) === 1;
  }

  text<T extends string>(value: T): T {
    const length = this.num(value.length);
    let out = "";
    for (let i = 0; i < length; i++) {
      out += String.fromCharCode(this.num(value.charCodeAt(i)));
    }
    // A type or a kind is a plain name, so the text of the stream is the value.
    return (this.reading ? out : value) as T;
  }

  /** The length of an array in the stream. The sim state has its fixed arrays already, so a different length is an error. */
  length(expected: number): void {
    const stored = this.num(expected);
    if (stored !== expected) {
      throw new Error(
        `Game state has ${stored} entries, but ${expected} are needed`
      );
    }
  }

  private reserve(size: number): void {
    if (this.reading) {
      if (this.offset + size > this.view.byteLength) {
        throw new Error("Game state is too short");
      }
      return;
    }
    if (this.offset + size <= this.view.byteLength) return;
    const grown = new Uint8Array(this.view.byteLength * 2);
    grown.set(new Uint8Array(this.view.buffer));
    this.view = new DataView(grown.buffer);
  }
}

const vec = (c: Codec, v: { x: number; y: number; z: number }): void => {
  v.x = c.num(v.x);
  v.y = c.num(v.y);
  v.z = c.num(v.z);
};

const quat = (
  c: Codec,
  q: { x: number; y: number; z: number; w: number }
): void => {
  vec(c, q);
  q.w = c.num(q.w);
};

const truck = (c: Codec, t: TruckState): void => {
  t.id = c.num(t.id);
  t.type = c.text(t.type);
  vec(c, t.pos);
  quat(c, t.rot);
  vec(c, t.vel);
  vec(c, t.angVel);
  t.speed = c.num(t.speed);
  t.hp = c.num(t.hp);
  t.maxHp = c.num(t.maxHp);
  c.length(t.hitCooldowns.length);
  for (let i = 0; i < t.hitCooldowns.length; i++) {
    t.hitCooldowns[i] = c.num(t.hitCooldowns[i]);
  }
  c.length(t.ballTurns.length);
  for (let i = 0; i < t.ballTurns.length; i++) {
    t.ballTurns[i] = c.num(t.ballTurns[i]);
  }
  c.length(t.bladeCuts.length);
  for (let i = 0; i < t.bladeCuts.length; i++) {
    t.bladeCuts[i] = c.num(t.bladeCuts[i]);
    t.bladeNext[i] = c.num(t.bladeNext[i]);
  }
  c.length(t.wheels.length);
  for (const w of t.wheels) {
    w.contact = c.flag(w.contact);
    w.suspensionLength = c.num(w.suspensionLength);
    w.steerRad = c.num(w.steerRad);
    // AIDEV-NOTE: `spinRad` is not saved. It only turns the wheel model, and a new controller starts at 0 after a restore.
  }
  t.brakeLights = c.flag(t.brakeLights);
  t.boostMeter = c.num(t.boostMeter);
  t.boostActive = c.flag(t.boostActive);
  t.boostReady = c.flag(t.boostReady);
  t.boostRestartTicks = c.num(t.boostRestartTicks);
  t.airSteer = c.num(t.airSteer);
  t.slideSine = c.num(t.slideSine);
  t.selfRightPhase = c.text(t.selfRightPhase);
  t.selfRightTicks = c.num(t.selfRightTicks);
  t.flipCooldownTicks = c.num(t.flipCooldownTicks);
  vec(c, t.rightingFromPos);
  quat(c, t.rightingFromRot);
  quat(c, t.rightingToRot);
  t.shieldTicks = c.num(t.shieldTicks);
  t.speedTicks = c.num(t.speedTicks);
  t.speedShare = c.num(t.speedShare);
  t.powerTicks = c.num(t.powerTicks);
  t.powerCooldownTicks = c.num(t.powerCooldownTicks);
  t.stunTicks = c.num(t.stunTicks);
  t.stunImmuneTicks = c.num(t.stunImmuneTicks);
  t.launchX = c.num(t.launchX);
  t.launchZ = c.num(t.launchZ);
  t.slowTicks = c.num(t.slowTicks);
  t.slowShare = c.num(t.slowShare);
  t.chillTicks = c.num(t.chillTicks);
  t.frozenTicks = c.num(t.frozenTicks);
  t.frozenBy = c.num(t.frozenBy);
  t.freezeImmuneTicks = c.num(t.freezeImmuneTicks);
  t.fireTicks = c.num(t.fireTicks);
  t.fireOwner = c.num(t.fireOwner);
  t.fireDealt = c.num(t.fireDealt);
  t.rammedBy = c.num(t.rammedBy);
  t.rammedTicks = c.num(t.rammedTicks);
  t.pitTicks = c.num(t.pitTicks);
  t.pitBy = c.num(t.pitBy);
  t.spikesTicks = c.num(t.spikesTicks);
  t.trapDealt = c.num(t.trapDealt);
};

const pad = (c: Codec, p: PadState): void => {
  p.kind = c.text(p.kind);
  p.respawnTicks = c.num(p.respawnTicks);
};

const trail = (c: Codec, t: TrailState): void => {
  t.owner = c.num(t.owner);
  t.power = c.text(t.power);
  t.x = c.num(t.x);
  t.z = c.num(t.z);
  t.ticks = c.num(t.ticks);
};

const movable = (c: Codec, m: MovableState): void => {
  m.type = c.text(m.type);
  vec(c, m.pos);
  quat(c, m.rot);
  vec(c, m.vel);
  m.crushed = c.flag(m.crushed);
};

const barrel = (c: Codec, b: BarrelState): void => {
  vec(c, b.pos);
  quat(c, b.rot);
  b.phase = c.text(b.phase);
  b.fuseTicks = c.num(b.fuseTicks);
  b.by = c.num(b.by);
  b.root = c.num(b.root);
  c.length(b.chainShares.length);
  for (let i = 0; i < b.chainShares.length; i++) {
    b.chainShares[i] = c.num(b.chainShares[i]);
  }
};

const state = (c: Codec, s: SimState): void => {
  if (c.num(GAME_STATE_VERSION) !== GAME_STATE_VERSION) {
    throw new Error("Game state has another version");
  }
  s.tick = c.num(s.tick);
  s.rng.seed = c.num(s.rng.seed);
  c.length(s.trucks.length);
  for (const t of s.trucks) truck(c, t);
  c.length(s.pads.length);
  for (const p of s.pads) pad(c, p);
  c.length(s.trails.length);
  for (const t of s.trails) trail(c, t);
  c.length(s.movables.length);
  for (const m of s.movables) movable(c, m);
  c.length(s.barrels.length);
  for (const b of s.barrels) barrel(c, b);
};

/** The match state as bytes: the tick, the generator, the trucks, the pads, the trails, the movables and the barrels. Not the physics world. */
export const serializeGameState = (source: SimState): Uint8Array => {
  const codec = new Codec(false);
  // The writer never changes the state, because each method returns the value that it gets.
  state(codec, source);
  return codec.bytes();
};

/** Writes the bytes into `out` in place. `out` must have the same trucks, pads, trails, movables and barrels as the writer. */
export const deserializeGameState = (
  bytes: Uint8Array,
  out: SimState
): void => {
  state(new Codec(true, bytes), out);
};
