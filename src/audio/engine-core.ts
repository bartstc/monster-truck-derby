/** The character of an engine. All values are 0..1. A missing layer is off. */
export interface EngineParams {
  exhaust: number;
  bark: number;
  sub: number;
  lope: number;
  blower: number;
  intake: number;
  crackle: number;
  dirt: number;
  open: number;
  size: number;
  howl?: number;
  growl?: number;
  clatter?: number;
  turbo?: number;
  turbine?: number;
  hum?: number;
  fire?: number;
  pump?: number;
  rattle?: number;
  /** 1: no clatter, rattle or pump without gas. */
  calm?: number;
  /** 1: the load follows in about 0.25 s, so a sudden lift does not cut the sound. */
  soft?: number;
}

/** The engine of one truck type, from `src/data/truck-voices.json`. */
export interface EngineVoice {
  /** The firing pattern, a key of `LAYOUTS`. */
  layout: string;
  idleRpm: number;
  redlineRpm: number;
  params: EngineParams;
}

/** A message from `EngineSound` to the worklet. Each field is optional. */
export interface EngineMessage {
  voice?: EngineVoice;
  rpm?: number;
  load?: number;
  /** Ends the processor. Without it, the processor runs as long as the context. */
  stop?: boolean;
}

/** The name of the worklet processor. */
export const ENGINE_PROCESSOR = "truck-engine";

const LEFT = 0;
const RIGHT = 1;
const BOTH = 2;

/** One firing in an engine cycle (two turns of the crank). */
interface Firing {
  /** The time in the cycle, 0..1. */
  at: number;
  side: number;
  strength: number;
}

const CROSS_SIDES = [0, 1, 1, 0, 1, 0, 0, 1];

const evenly = (
  strengths: readonly number[],
  sideOf: (index: number) => number
): Firing[] =>
  strengths.map((strength, i) => ({
    at: i / strengths.length,
    side: sideOf(i),
    strength,
  }));

const LAYOUTS: Readonly<Record<string, readonly Firing[]>> = {
  // A cross-plane V8: each bank fires unevenly. That is the burble.
  v8cross: evenly(
    [1, 0.86, 1.08, 0.92, 1.04, 0.83, 1.1, 0.95],
    (i) => CROSS_SIDES[i]
  ),
  v8flat: evenly(
    [0.98, 1.03, 0.98, 1.03, 0.98, 1.03, 0.98, 1.03],
    (i) => i % 2
  ),
  // One dead cylinder, and one that fires late.
  v8dead: evenly(
    [1.1, 0.8, 1.15, 0.12, 1, 0.55, 1.2, 0.9],
    (i) => CROSS_SIDES[i]
  ).map((firing, i) =>
    i === 5 ? { ...firing, at: firing.at + 0.012 } : firing
  ),
  v6odd: [1.12, 0.85, 1.05, 0.9, 1.1, 0.82].map((strength, i) => ({
    at: [0, 90, 240, 330, 480, 570][i] / 720,
    side: i % 2,
    strength,
  })),
  i6: evenly([1, 0.97, 1.02, 0.98, 1.01, 0.99], () => BOTH),
  i4: evenly([1.12, 0.92, 1.05, 0.96], () => BOTH),
};

const TAU = Math.PI * 2;
const PIPE_SIZE = 4096;

const createBank = () => ({
  e: 0,
  a: 0,
  n1: 0,
  pipe: new Float32Array(PIPE_SIZE),
  w: 0,
  lp: 0,
  lp2: 0,
  hp: 0,
  hx: 0,
  i1: 0,
  i2: 0,
  // The two throat filters of `growl`.
  f1l: 0,
  f1b: 0,
  f2l: 0,
  f2b: 0,
  // The filters of `fire`.
  r1: 0,
  r2: 0,
  c1: 0,
  c2: 0,
  // The filters of the air noise.
  j1: 0,
  j2: 0,
});

/** A piece of steel that rings at `frequency` Hz for about `seconds`. */
class Ringer {
  private readonly a: number;
  private readonly b: number;
  private y1 = 0;
  private y2 = 0;

  constructor(frequency: number, seconds: number, sampleRate: number) {
    const r = Math.exp(-1 / (seconds * sampleRate));
    this.a = 2 * r * Math.cos((TAU * frequency) / sampleRate);
    this.b = r * r;
  }

  next(x: number): number {
    const y = x + this.a * this.y1 - this.b * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/**
 * The engine synthesizer of the truck voices lab (`specs/truck-voices-lab/engine-core.js`). It runs in the engine
 * worklet.
 * AIDEV-NOTE: Audio only, so `Math.sin` and `Math.exp` are correct here. `process()` allocates nothing. The order of the
 * `random()` calls is the same as in the lab, so both give the same samples.
 */
export class EngineCore {
  rpm: number;
  load = 0;
  targetRpm: number;
  targetLoad = 0;
  private readonly p: Required<EngineParams>;
  private readonly layout: readonly Firing[];
  private readonly topRpm: number;
  private readonly dt: number;
  /** The place in the engine cycle, 0..1, and the next firing. */
  private phase = 0;
  private next = 0;
  /** The place in a group of four cycles, for the tones that follow the firings. */
  private cycle = 0;
  private seconds = 0;
  private seed: number;
  private pop = 0;
  /** The strength of the last firing. */
  private shake = 0;
  /** The strikes of this sample on the steel layers. */
  private knock = 0;
  private tick = 0;
  /** The air noise of this sample: the turbo, the turbine and the sparks. */
  private air = 0;
  private blowerPhase = 0;
  private spool = 0;
  private vent = 0;
  private turboPhase = 0;
  private jet = 0;
  private jetPhase = 0;
  private wobble = 0;
  private wobbleTarget = 0;
  private wobbleUntil = 0;
  private humPhase = 0;
  private coilPhase = 0;
  private spark = 0;
  private pumpPhase = 0;
  private readonly banks = [createBank(), createBank()];
  private readonly clatter: readonly Ringer[];
  private readonly rattle: readonly Ringer[];

  constructor(
    private readonly sampleRate: number,
    voice: EngineVoice,
    seed = 1
  ) {
    this.p = {
      howl: 0,
      growl: 0,
      clatter: 0,
      turbo: 0,
      turbine: 0,
      hum: 0,
      fire: 0,
      pump: 0,
      rattle: 0,
      calm: 0,
      soft: 0,
      ...voice.params,
    };
    this.layout = LAYOUTS[voice.layout] ?? LAYOUTS.v8cross;
    this.topRpm = voice.redlineRpm;
    this.rpm = voice.idleRpm;
    this.targetRpm = voice.idleRpm;
    this.dt = 1 / sampleRate;
    this.seed = seed >>> 0 || 1;
    this.clatter = [
      new Ringer(1450, 0.012, sampleRate),
      new Ringer(2900, 0.006, sampleRate),
    ];
    this.rattle = [
      new Ringer(1130, 0.03, sampleRate),
      new Ringer(1870, 0.022, sampleRate),
      new Ringer(3170, 0.014, sampleRate),
    ];
  }

  /** Writes the next samples of both channels. */
  process(left: Float32Array, right: Float32Array): void {
    const { sampleRate, p, banks, dt } = this;
    const firings = this.layout.length;
    const k = 1 - Math.exp(-dt / 0.03);
    const kLoad = 1 - Math.exp(-dt / (0.03 + 0.22 * p.soft));
    const rise = 1 - Math.exp(-dt / 0.00025);
    const delay = Math.min(4000, (0.0022 + 0.0052 * p.size) * sampleRate) | 0;
    const gain = 1 + p.dirt * 7;
    const level = Math.tanh(0.75 * gain + 0.25);
    for (let i = 0; i < left.length; i++) {
      this.rpm += (this.targetRpm - this.rpm) * k;
      this.load += (this.targetLoad - this.load) * kLoad;
      this.seconds += dt;
      const { rpm, load } = this;
      const rev = Math.min(1, rpm / (this.topRpm * 1.05));
      const idle = Math.max(0, 1 - rpm / (this.topRpm * 0.42));
      const metal = 1 - p.calm * (1 - load);
      const step = (rpm / 120) * dt;
      this.phase += step;
      this.cycle = (this.cycle + step) % 4;
      if (this.phase >= 1) {
        this.phase -= 1;
        this.next = 0;
      }
      this.knock = 0;
      this.tick = 0;
      if (this.next < firings && this.phase >= this.layout[this.next].at) {
        this.fire(idle, metal);
      }
      this.pop *= 1 - dt / 0.02;
      const fall = Math.exp(
        -dt / (0.0011 + 0.0022 * p.size + 0.0012 * (1 - rev))
      );
      const cut =
        1 -
        Math.exp(
          -TAU *
            dt *
            (350 +
              (700 + 6500 * p.open) *
                (0.22 + 0.78 * load) *
                (0.45 + 0.55 * rev) +
              2500 * this.pop)
        );
      this.air = 0;
      const tones = this.tones(rev, idle, metal);
      const steel = this.steel();
      const sub = this.sub(firings);
      const rough =
        p.growl > 0
          ? 0.6 + 0.4 * Math.sin(this.seconds * TAU * (17 + 9 * load))
          : 1;
      const throat1 =
        2 *
        Math.sin(
          (Math.PI * (190 + 150 * load + 40 * Math.sin(this.seconds * 2.3))) /
            sampleRate
        );
      const throat2 = 2 * Math.sin((Math.PI * (520 + 330 * load)) / sampleRate);
      for (let c = 0; c < 2; c++) {
        const b = banks[c];
        b.a *= fall;
        b.e += (b.a - b.e) * rise;
        const white = this.random() * 2 - 1;
        b.n1 += (white - b.n1) * 0.45;
        let x = b.e * p.exhaust + b.e * b.n1 * p.bark * 2.6;
        // Header pipe: the pressure wave returns inverted.
        const q = (b.w - delay) & (PIPE_SIZE - 1);
        const back = b.pipe[q] * 0.6 + b.pipe[(q + 1) & (PIPE_SIZE - 1)] * 0.4;
        x -= back * (0.42 + 0.2 * p.size);
        b.pipe[b.w] = x;
        b.w = (b.w + 1) & (PIPE_SIZE - 1);
        // Intake: a band of noise that breathes with the firings.
        const intake = white * (0.25 + b.e) * p.intake * load * 0.9;
        b.i1 += (intake - b.i1) * 0.12;
        b.i2 += (b.i1 - b.i2) * 0.03;
        x += (b.i1 - b.i2) * 1.6;
        b.hp = 0.9965 * (b.hp + x - b.hx);
        b.hx = x;
        b.lp += (b.hp - b.lp) * cut;
        b.lp2 += (b.lp - b.lp2) * Math.min(1, cut * 1.8);
        let body = b.lp2 * 1.15;
        // Growl: two moving bands, as the throat of an animal.
        if (p.growl > 0) {
          b.f1l += throat1 * b.f1b;
          b.f1b += throat1 * (body - b.f1l - 0.22 * b.f1b);
          b.f2l += throat2 * b.f2b;
          b.f2b += throat2 * (body - b.f2l - 0.25 * b.f2b);
          body =
            body * (1 - 0.55 * p.growl) +
            (b.f1b * 0.75 + b.f2b * 0.6) * p.growl * rough * 1.5;
        }
        // Fire: a deep roar that never stops.
        if (p.fire > 0) {
          b.r1 += (white - b.r1) * 0.05;
          b.r2 += (b.r1 - b.r2) * 0.012;
          b.c1 += 0.021 * b.c2;
          b.c2 += 0.021 * (b.r1 - b.r2 - b.c1 - 0.12 * b.c2);
          body +=
            ((b.r1 - b.r2) * 1.1 + b.c2 * 0.9) *
            p.fire *
            (1.1 + 1.2 * load) *
            (0.75 + 0.25 * Math.sin(this.seconds * 8.5 + c));
        }
        const y = Math.tanh((body + sub + 0.09 * p.dirt * load) * gain) / level;
        b.j1 += (white * this.air - b.j1) * 0.5;
        b.j2 += (b.j1 - b.j2) * 0.06;
        (c ? right : left)[i] =
          ((y * 0.62 + tones) * (0.5 + 0.5 * Math.max(load, idle * 0.7)) +
            (b.j1 - b.j2 * 0.6) +
            steel) *
          0.6;
      }
      const m = (left[i] + right[i]) * 0.5;
      left[i] = m + (left[i] - m) * 0.6;
      right[i] = m + (right[i] - m) * 0.6;
    }
  }

  /** One firing. At idle the cam makes some firings weak: the lope. */
  private fire(idle: number, metal: number): void {
    const { p, load, banks } = this;
    const share = this.layout.length / 8;
    const c = this.next++;
    const { side, strength } = this.layout[c];
    const weak = this.random() < p.lope * idle * 0.55 ? 0.25 : 1;
    const jitter =
      1 + (this.random() - 0.5) * (0.25 + p.bark * 0.5 + p.lope * idle);
    const pulse =
      strength *
      jitter *
      weak *
      (0.42 + 0.58 * load) *
      (1 + p.lope * idle * (c % 4 === 0 ? 0.9 : 0)) *
      (1.25 - 0.25 * share);
    if (side !== RIGHT) banks[LEFT].a += pulse;
    if (side !== LEFT) banks[RIGHT].a += pulse;
    if (
      load < 0.15 &&
      this.rpm > this.topRpm * 0.36 &&
      this.random() < (p.crackle * 0.13) / share
    ) {
      banks[c % 2].a += 1.6 + this.random() * 2;
      this.pop = 1;
    }
    this.knock =
      p.clatter * (0.6 + 0.8 * this.random()) * (0.55 + 0.45 * load) * metal;
    if (this.random() < p.rattle * (0.35 + 0.65 * idle)) {
      this.tick = p.rattle * (0.3 + this.random()) * metal;
    }
    this.shake = pulse;
  }

  /** The layers with a pitch. They skip the distortion. */
  private tones(rev: number, idle: number, metal: number): number {
    const { p } = this;
    let sum = 0;
    if (p.blower > 0) sum += this.blower(rev);
    if (p.howl > 0) sum += this.howl(rev);
    if (p.turbo > 0) sum += this.turbo(rev);
    if (p.turbine > 0) sum += this.turbine(rev);
    if (p.hum > 0) sum += this.hum(rev, idle);
    if (p.pump > 0) sum += this.pump(metal);
    return sum;
  }

  /** Supercharger: a gear whine that follows the rpm, louder under load. */
  private blower(rev: number): number {
    this.blowerPhase += (this.rpm / 60) * 15.5 * this.dt;
    if (this.blowerPhase > 1e6) this.blowerPhase -= 1e6;
    const w = this.blowerPhase * TAU;
    return (
      (Math.sin(w) +
        0.55 * Math.sin(2 * w + 0.6 * Math.sin(w / 15.5)) +
        0.3 * Math.sin(3.02 * w) +
        0.2 * Math.sin(1.5 * w)) *
      this.p.blower *
      (0.12 + 0.88 * this.load) *
      Math.pow(rev, 1.3) *
      0.34
    );
  }

  /** The clean note of an engine with even firings. */
  private howl(rev: number): number {
    const a = this.cycle * this.layout.length * TAU;
    return (
      (Math.sin(a) +
        0.7 * Math.sin(2 * a + 0.5) +
        0.35 * Math.sin(3 * a) +
        0.5 * Math.sin(a / 2) +
        0.15 * Math.sin(5 * a)) *
      this.p.howl *
      (0.15 + 0.85 * this.load) *
      rev *
      0.2
    );
  }

  /** A whistle that climbs late, and a blow-off when the gas goes. */
  private turbo(rev: number): number {
    const { p, load, dt } = this;
    const goal = load * (0.25 + 0.75 * rev);
    const old = this.spool;
    this.spool += ((goal - old) * dt) / (goal > old ? 0.55 : 0.28);
    if (load < 0.3 && old > 0.45 && this.vent < 0.02) this.vent = 1;
    this.vent *= 1 - dt / 0.11;
    this.turboPhase = (this.turboPhase + (1500 + 4300 * this.spool) * dt) % 100;
    const a = this.turboPhase * TAU;
    const venting =
      this.vent > 0.02
        ? this.vent * 0.5 * (0.6 + 0.4 * Math.sin(this.seconds * 170))
        : 0;
    this.air += p.turbo * (this.spool * this.spool * 0.05 + venting);
    return (
      (Math.sin(a) + 0.3 * Math.sin(2.01 * a)) *
      p.turbo *
      Math.pow(this.spool, 1.5) *
      0.13
    );
  }

  /** A jet that follows the gas late and is not steady. */
  private turbine(rev: number): number {
    const { p, load, dt } = this;
    if (this.seconds > this.wobbleUntil) {
      this.wobbleUntil = this.seconds + 0.06 + this.random() * 0.16;
      this.wobbleTarget = this.random() - 0.5;
    }
    this.wobble += ((this.wobbleTarget - this.wobble) * dt) / 0.05;
    const goal = 0.28 + 0.72 * load * (0.4 + 0.6 * rev);
    this.jet += ((goal - this.jet) * dt) / 0.8;
    const frequency = (420 + 1650 * this.jet) * (1 + 0.09 * this.wobble);
    this.jetPhase = (this.jetPhase + frequency * dt) % 100;
    const a = this.jetPhase * TAU;
    this.air +=
      p.turbine * Math.pow(this.jet, 1.5) * 0.35 * (1 + 0.9 * this.wobble);
    return (
      (Math.sin(a) +
        0.5 * Math.sin(1.52 * a) +
        0.45 * Math.sin(2.31 * a) +
        0.25 * Math.sin(3.7 * a)) *
      p.turbine *
      (0.25 + 0.75 * this.jet) *
      0.15
    );
  }

  /** A 100 Hz transformer, a coil whine, and sparks at idle. */
  private hum(rev: number, idle: number): number {
    const { p, load, dt } = this;
    this.humPhase = (this.humPhase + 100 * dt) % 1;
    this.coilPhase =
      (this.coilPhase + (520 + 1150 * rev + 260 * load) * dt) % 1000;
    const h = this.humPhase * TAU;
    const a = this.coilPhase * TAU;
    const buzz = Math.tanh(
      3 *
        (Math.sin(h) +
          0.6 * Math.sin(2 * h) +
          0.5 * Math.sin(5 * h) +
          0.35 * Math.sin(11 * h))
    );
    if (this.random() < dt * 7 * p.hum * (0.4 + idle)) this.spark = 1;
    this.spark *= 1 - dt / 0.006;
    this.air += this.spark * p.hum * 0.55;
    return (
      p.hum *
      (buzz * 0.13 * (1 - 0.4 * load) +
        (Math.sin(a) + Math.sin(a * 1.007)) * 0.075 * (0.35 + 0.65 * load))
    );
  }

  /** The whine of a hydraulic pump. */
  private pump(metal: number): number {
    const { p, load } = this;
    this.pumpPhase =
      (this.pumpPhase +
        (this.rpm / 60) *
          21 *
          (1 - 0.05 * load + 0.012 * Math.sin(this.seconds * 31)) *
          this.dt) %
      3000;
    const a = this.pumpPhase * TAU;
    return (
      Math.tanh(
        1.6 * (Math.sin(a) + 0.4 * Math.sin(2 * a) + 0.35 * Math.sin(a / 3))
      ) *
      p.pump *
      metal *
      (0.35 + 0.4 * load + 0.25 * this.shake) *
      0.13
    );
  }

  /** The diesel clatter and the loose metal. */
  private steel(): number {
    const { p, clatter, rattle, knock, tick } = this;
    let sum = 0;
    if (p.clatter > 0) {
      sum +=
        clatter[0].next(knock * 0.5) * 0.16 +
        clatter[1].next(knock * 0.6) * 0.12;
    }
    if (p.rattle > 0) {
      sum +=
        (rattle[0].next(tick) +
          rattle[1].next(tick * 0.8) +
          rattle[2].next(tick * 0.7)) *
        0.085;
    }
    return sum;
  }

  /** The low tone. It stays near 50 to 200 Hz at each rpm. */
  private sub(firings: number): number {
    const a = this.cycle * firings * TAU;
    const rate = (this.rpm / 120) * firings;
    const high = Math.min(1, Math.max(0, (rate - 120) / 106));
    const low =
      Math.sin(a) * (1 - high) +
      Math.sin(a / 2) * (0.3 + 0.7 * high) +
      Math.sin(a / 4) * 0.6 * high * high;
    return Math.tanh(low * 1.6) * this.p.sub * (0.4 + 0.6 * this.load) * 0.62;
  }

  /** xorshift32. */
  private random(): number {
    let x = this.seed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.seed = x >>> 0;
    return this.seed / 4294967296;
  }
}
