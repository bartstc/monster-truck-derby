/** The character of the synthetic V8. All values are 0..1. */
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
}

/** A message from `EngineSound` to the worklet. Each field is optional. */
export interface EngineMessage {
  params?: EngineParams;
  rpm?: number;
  load?: number;
  /** Ends the processor. Without it, the processor runs as long as the context. */
  stop?: boolean;
}

/** The name of the worklet processor. */
export const ENGINE_PROCESSOR = "truck-engine";

interface Bank {
  e: number;
  a: number;
  n1: number;
  pipe: Float32Array;
  w: number;
  lp: number;
  lp2: number;
  hp: number;
  hx: number;
  i1: number;
  i2: number;
}

/** A cross-plane V8: each bank fires unevenly. That is the burble. */
const BANK = [0, 1, 1, 0, 1, 0, 0, 1];
const EVEN = [1, 0.86, 1.08, 0.92, 1.04, 0.83, 1.1, 0.95];
const PIPE_SIZE = 4096;

const createBank = (): Bank => ({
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
});

/**
 * A V8 synthesizer, from the truck sound lab (`specs/truck-sound-lab/engine-core.js`). It runs in the engine worklet.
 * AIDEV-NOTE: Audio only, so `Math.sin` and `Math.exp` are correct here. `process()` allocates nothing.
 */
export class EngineCore {
  rpm = 900;
  load = 0;
  targetRpm = 900;
  targetLoad = 0;
  private phase = 0;
  private next = 0;
  private seed: number;
  private blow = 0;
  private pop = 0;
  private readonly banks: [Bank, Bank] = [createBank(), createBank()];

  constructor(
    private readonly sampleRate: number,
    readonly params: EngineParams,
    seed = 1
  ) {
    this.seed = seed >>> 0 || 1;
  }

  /** Writes the next samples of both channels. */
  process(left: Float32Array, right: Float32Array): void {
    const { sampleRate, params: p, banks } = this;
    const dt = 1 / sampleRate;
    const k = 1 - Math.exp(-dt / 0.03);
    for (let i = 0; i < left.length; i++) {
      this.rpm += (this.targetRpm - this.rpm) * k;
      this.load += (this.targetLoad - this.load) * k;
      const { rpm, load } = this;
      const rev = Math.min(1, rpm / 6500);
      const idle = Math.max(0, 1 - rpm / 2600);
      this.phase += (rpm / 120) * dt;
      if (this.phase >= 1) {
        this.phase -= 1;
        this.next = 0;
      }
      // One firing. At idle the cam makes some firings weak: the lope.
      if (this.next < 8 && this.phase >= this.next / 8) {
        const c = this.next++;
        const weak = this.random() < p.lope * idle * 0.55 ? 0.25 : 1;
        const jitter =
          1 + (this.random() - 0.5) * (0.25 + p.bark * 0.5 + p.lope * idle);
        const bank = banks[BANK[c]];
        bank.a +=
          EVEN[c] *
          jitter *
          weak *
          (0.42 + 0.58 * load) *
          (1 + p.lope * idle * (c % 4 === 0 ? 0.9 : 0));
        if (load < 0.15 && rpm > 2200 && this.random() < p.crackle * 0.13) {
          bank.a += 1.6 + this.random() * 2;
          this.pop = 1;
        }
      }
      this.pop *= 1 - dt / 0.02;
      const fall = Math.exp(
        -dt / (0.0011 + 0.0022 * p.size + 0.0012 * (1 - rev))
      );
      const rise = 1 - Math.exp(-dt / 0.00025);
      const delay = Math.min(4000, (0.0022 + 0.0052 * p.size) * sampleRate) | 0;
      const cut =
        1 -
        Math.exp(
          -6.283 *
            dt *
            (350 +
              (700 + 6500 * p.open) *
                (0.22 + 0.78 * load) *
                (0.45 + 0.55 * rev) +
              2500 * this.pop)
        );
      // Supercharger: a gear whine that follows the rpm, louder under load.
      this.blow += (rpm / 60) * 15.5 * dt;
      if (this.blow > 1e6) this.blow -= 1e6;
      const w = this.blow * 6.28318;
      const whine =
        (Math.sin(w) +
          0.55 * Math.sin(2 * w + 0.6 * Math.sin(w / 15.5)) +
          0.3 * Math.sin(3.02 * w) +
          0.2 * Math.sin(1.5 * w)) *
        p.blower *
        (0.12 + 0.88 * load) *
        Math.pow(rev, 1.3) *
        0.34;
      const s4 = Math.sin(this.phase * 25.1327);
      const s2 = Math.sin(this.phase * 12.5664);
      const s8 = Math.sin(this.phase * 50.2655);
      const hiMix = Math.min(1, Math.max(0, (rpm - 1800) / 1600));
      // The sub stays near 50 to 200 Hz.
      const lowMix =
        s8 * (1 - hiMix) + s4 * (0.3 + 0.7 * hiMix) + s2 * 0.6 * hiMix * hiMix;
      const sub = Math.tanh(lowMix * 1.6) * p.sub * (0.4 + 0.6 * load) * 0.62;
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
        const g = 1 + p.dirt * 7;
        const y =
          Math.tanh((b.lp2 * 1.15 + sub + 0.09 * p.dirt * load) * g) /
          Math.tanh(0.75 * g + 0.25);
        (c ? right : left)[i] =
          (y * 0.62 + whine) * (0.5 + 0.5 * Math.max(load, idle * 0.7)) * 0.6;
      }
      const m = (left[i] + right[i]) * 0.5;
      left[i] = m + (left[i] - m) * 0.6;
      right[i] = m + (right[i] - m) * 0.6;
    }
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
