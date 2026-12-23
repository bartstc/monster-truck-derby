// Engine synthesiser, version 2. Same ten parameters as version 1, plus firing patterns and extra layers.
// With layout 'v8cross' and all extras at 0 it is the engine that the game has now. No allocation in process().
export const BASE = {
  exhaust: 1,
  bark: 0.35,
  sub: 0.4,
  lope: 0.4,
  blower: 0.12,
  intake: 0.3,
  crackle: 0.3,
  dirt: 0.3,
  open: 0.5,
  size: 0.55,
};
export const EXTRA = {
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
};
// calm: 1 = no clatter, loose metal or pump without gas. soft: 1 = the load follows slowly (about 0.25 s), so a gear change does not cut the sound.
// One engine cycle (two turns of the crank): [when 0..1, side: 0 left, 1 right, 2 both, strength]
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const E8 = [1, 0.86, 1.08, 0.92, 1.04, 0.83, 1.1, 0.95],
  B8 = [0, 1, 1, 0, 1, 0, 0, 1];
export const LAYOUTS = {
  v8cross: seq(8, (i) => [i / 8, B8[i], E8[i]]),
  v8flat: seq(8, (i) => [i / 8, i % 2, 0.98 + (i % 2) * 0.05]),
  v8dead: seq(8, (i) => [
    i / 8 + (i === 5 ? 0.012 : 0),
    B8[i],
    [1.1, 0.8, 1.15, 0.12, 1, 0.55, 1.2, 0.9][i],
  ]),
  v6odd: [0, 90, 240, 330, 480, 570].map((d, i) => [
    d / 720,
    i % 2,
    [1.12, 0.85, 1.05, 0.9, 1.1, 0.82][i],
  ]),
  i6: seq(6, (i) => [i / 6, 2, [1, 0.97, 1.02, 0.98, 1.01, 0.99][i]]),
  i4: seq(4, (i) => [i / 4, 2, [1.12, 0.92, 1.05, 0.96][i]]),
};
const TAU = Math.PI * 2;
export class EngineCore {
  constructor(sr, seed = 1) {
    this.sr = sr;
    this.p = { ...BASE, ...EXTRA };
    this.setLayout("v8cross");
    this.max = 6000;
    this.rpm = this.targetRpm = 900;
    this.load = this.targetLoad = 0;
    this.s = seed >>> 0 || 1;
    this.phase = 0;
    this.next = 0;
    this.cyc = 0;
    this.blow = 0;
    this.pop = 0;
    this.spool = 0;
    this.jet = 0;
    this.vent = 0;
    this.tp = 0;
    this.jp = 0;
    this.hp1 = 0;
    this.hp2 = 0;
    this.pp = 0;
    this.t = 0;
    this.wob = 0;
    this.wobT = 0;
    this.fl = 0;
    this.spark = 0;
    this.shake = 0;
    this.res = [
      [1450, 0.012],
      [2900, 0.006],
      [1130, 0.03],
      [1870, 0.022],
      [3170, 0.014],
    ].map(([f, d]) => {
      const r = Math.exp(-1 / (d * sr));
      return { a: 2 * r * Math.cos((TAU * f) / sr), b: r * r, y1: 0, y2: 0 };
    });
    this.ch = [0, 1].map(() => ({
      e: 0,
      a: 0,
      n1: 0,
      pipe: new Float32Array(4096),
      w: 0,
      lp: 0,
      lp2: 0,
      hp: 0,
      hx: 0,
      i1: 0,
      i2: 0,
      f1l: 0,
      f1b: 0,
      f2l: 0,
      f2b: 0,
      r1: 0,
      r2: 0,
      c1: 0,
      c2: 0,
      j1: 0,
      j2: 0,
      v1: 0,
    }));
  }
  setLayout(n) {
    this.layout = LAYOUTS[n];
    this.n = this.layout.length;
    this.next = 0;
    this.phase = 0;
  }
  set(d) {
    Object.assign(this.p, EXTRA, d.p);
    if (LAYOUTS[d.layout] !== this.layout) this.setLayout(d.layout);
    this.max = d.rpm[1];
  }
  rnd() {
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x >>> 0;
    return this.s / 4294967296;
  }
  ring(i, x) {
    const r = this.res[i],
      y = x + r.a * r.y1 - r.b * r.y2;
    r.y2 = r.y1;
    r.y1 = y;
    return y;
  }
  process(L, R, n = L.length) {
    const { sr, p, ch, layout, n: N } = this,
      dt = 1 / sr,
      k = 1 - Math.exp(-dt / 0.03),
      kLoad = 1 - Math.exp(-dt / (0.03 + 0.22 * p.soft)),
      norm = N / 8;
    for (let i = 0; i < n; i++) {
      this.rpm += (this.targetRpm - this.rpm) * k;
      this.load += (this.targetLoad - this.load) * kLoad;
      this.t += dt;
      const rpm = this.rpm,
        load = this.load,
        rev = Math.min(1, rpm / (this.max * 1.05)),
        idle = Math.max(0, 1 - rpm / (this.max * 0.42)),
        fr = (rpm / 120) * N,
        metal = 1 - p.calm * (1 - load);
      this.phase += (rpm / 120) * dt;
      this.cyc = (this.cyc + (rpm / 120) * dt) % 4;
      if (this.phase >= 1) {
        this.phase -= 1;
        this.next = 0;
      }
      let knock = 0,
        tick = 0;
      if (this.next < N && this.phase >= layout[this.next][0]) {
        const c = this.next++,
          [, side, amp] = layout[c],
          weak = this.rnd() < p.lope * idle * 0.55 ? 0.25 : 1;
        const jit =
          1 + (this.rnd() - 0.5) * (0.25 + p.bark * 0.5 + p.lope * idle);
        const a =
          amp *
          jit *
          weak *
          (0.42 + 0.58 * load) *
          (1 + p.lope * idle * (c % 4 === 0 ? 0.9 : 0)) *
          (1.25 - 0.25 * norm);
        if (side !== 1) ch[0].a += a;
        if (side !== 0) ch[1].a += a;
        if (
          load < 0.15 &&
          rpm > this.max * 0.36 &&
          this.rnd() < (p.crackle * 0.13) / norm
        ) {
          ch[c % 2].a += 1.6 + this.rnd() * 2;
          this.pop = 1;
        }
        knock =
          p.clatter * (0.6 + 0.8 * this.rnd()) * (0.55 + 0.45 * load) * metal;
        if (this.rnd() < p.rattle * (0.35 + 0.65 * idle))
          tick = p.rattle * (0.3 + this.rnd()) * metal;
        this.shake = a;
      }
      this.pop *= 1 - dt / 0.02;
      const fall = Math.exp(
          -dt / (0.0011 + 0.0022 * p.size + 0.0012 * (1 - rev))
        ),
        rise = 1 - Math.exp(-dt / 0.00025),
        D = Math.min(4000, (0.0022 + 0.0052 * p.size) * sr) | 0;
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
      let add = 0,
        noise = 0; // whine-type layers that skip the distortion
      if (p.blower > 0) {
        this.blow += (rpm / 60) * 15.5 * dt;
        if (this.blow > 1e6) this.blow -= 1e6;
        const w = this.blow * TAU;
        add +=
          (Math.sin(w) +
            0.55 * Math.sin(2 * w + 0.6 * Math.sin(w / 15.5)) +
            0.3 * Math.sin(3.02 * w) +
            0.2 * Math.sin(1.5 * w)) *
          p.blower *
          (0.12 + 0.88 * load) *
          rev ** 1.3 *
          0.34;
      }
      if (p.howl > 0) {
        const a = this.cyc * N * TAU;
        add +=
          (Math.sin(a) +
            0.7 * Math.sin(2 * a + 0.5) +
            0.35 * Math.sin(3 * a) +
            0.5 * Math.sin(a / 2) +
            0.15 * Math.sin(5 * a)) *
          p.howl *
          (0.15 + 0.85 * load) *
          rev *
          0.2;
      }
      if (p.turbo > 0) {
        const g = load * (0.25 + 0.75 * rev),
          old = this.spool;
        this.spool += ((g - old) * dt) / (g > old ? 0.55 : 0.28);
        if (load < 0.3 && old > 0.45 && this.vent < 0.02) this.vent = 1;
        this.vent *= 1 - dt / 0.11;
        this.tp += (1500 + 4300 * this.spool) * dt;
        const a = this.tp * TAU;
        add +=
          (Math.sin(a) + 0.3 * Math.sin(2.01 * a)) *
          p.turbo *
          this.spool ** 1.5 *
          0.13;
        noise +=
          p.turbo *
          (this.spool ** 2 * 0.05 +
            (this.vent > 0.02
              ? this.vent * 0.5 * (0.6 + 0.4 * Math.sin(this.t * 170))
              : 0));
        if (load < 0.3) this.spool = Math.max(0, this.spool);
      }
      if (p.turbine > 0) {
        if (this.t > this.wobT) {
          this.wobT = this.t + 0.06 + this.rnd() * 0.16;
          this.wob = this.rnd() - 0.5;
        }
        this.fl += ((this.wob - this.fl) * dt) / 0.05;
        const g = 0.28 + 0.72 * load * (0.4 + 0.6 * rev);
        this.jet += ((g - this.jet) * dt) / 0.8;
        const f = (420 + 1650 * this.jet) * (1 + 0.09 * this.fl);
        this.jp += f * dt;
        const a = this.jp * TAU;
        add +=
          (Math.sin(a) +
            0.5 * Math.sin(1.52 * a) +
            0.45 * Math.sin(2.31 * a) +
            0.25 * Math.sin(3.7 * a)) *
          p.turbine *
          (0.25 + 0.75 * this.jet) *
          0.15;
        noise += p.turbine * this.jet ** 1.5 * 0.35 * (1 + 0.9 * this.fl);
      }
      if (p.hum > 0) {
        this.hp1 = (this.hp1 + 100 * dt) % 1;
        this.hp2 += (520 + 1150 * rev + 260 * load) * dt;
        const h = this.hp1 * TAU,
          a = this.hp2 * TAU,
          buzz = Math.tanh(
            3 *
              (Math.sin(h) +
                0.6 * Math.sin(2 * h) +
                0.5 * Math.sin(5 * h) +
                0.35 * Math.sin(11 * h))
          );
        add +=
          p.hum *
          (buzz * 0.13 * (1 - 0.4 * load) +
            (Math.sin(a) + Math.sin(a * 1.007)) * 0.075 * (0.35 + 0.65 * load));
        if (this.rnd() < dt * 7 * p.hum * (0.4 + idle)) this.spark = 1;
        this.spark *= 1 - dt / 0.006;
        noise += this.spark * p.hum * 0.55;
      }
      if (p.pump > 0) {
        this.pp +=
          (rpm / 60) *
          21 *
          (1 - 0.05 * load + 0.012 * Math.sin(this.t * 31)) *
          dt;
        const a = this.pp * TAU;
        add +=
          Math.tanh(
            1.6 * (Math.sin(a) + 0.4 * Math.sin(2 * a) + 0.35 * Math.sin(a / 3))
          ) *
          p.pump *
          metal *
          (0.35 + 0.4 * load + 0.25 * this.shake) *
          0.13;
      }
      let steel = 0;
      if (p.clatter > 0)
        steel +=
          this.ring(0, knock * 0.5) * 0.16 + this.ring(1, knock * 0.6) * 0.12;
      if (p.rattle > 0)
        steel +=
          (this.ring(2, tick) +
            this.ring(3, tick * 0.8) +
            this.ring(4, tick * 0.7)) *
          0.085;
      const ps = this.cyc * N * TAU,
        hi = Math.min(1, Math.max(0, (fr - 120) / 106)),
        low =
          Math.sin(ps) * (1 - hi) +
          Math.sin(ps / 2) * (0.3 + 0.7 * hi) +
          Math.sin(ps / 4) * 0.6 * hi * hi;
      const sub = Math.tanh(low * 1.6) * p.sub * (0.4 + 0.6 * load) * 0.62;
      const rough =
          p.growl > 0
            ? 0.6 + 0.4 * Math.sin(this.t * TAU * (17 + 9 * load))
            : 1,
        F1 =
          2 *
          Math.sin(
            (Math.PI * (190 + 150 * load + 40 * Math.sin(this.t * 2.3))) / sr
          ),
        F2 = 2 * Math.sin((Math.PI * (520 + 330 * load)) / sr);
      for (let c = 0; c < 2; c++) {
        const b = ch[c];
        b.a *= fall;
        b.e += (b.a - b.e) * rise;
        const wn = this.rnd() * 2 - 1;
        b.n1 += (wn - b.n1) * 0.45;
        let x = b.e * p.exhaust + b.e * b.n1 * p.bark * 2.6;
        const q = (b.w - D) & 4095;
        x -=
          (b.pipe[q] * 0.6 + b.pipe[(q + 1) & 4095] * 0.4) *
          (0.42 + 0.2 * p.size);
        b.pipe[b.w] = x;
        b.w = (b.w + 1) & 4095;
        const inx = wn * (0.25 + b.e) * p.intake * load * 0.9;
        b.i1 += (inx - b.i1) * 0.12;
        b.i2 += (b.i1 - b.i2) * 0.03;
        x += (b.i1 - b.i2) * 1.6;
        b.hp = 0.9965 * (b.hp + x - b.hx);
        b.hx = x;
        b.lp += (b.hp - b.lp) * cut;
        b.lp2 += (b.lp - b.lp2) * Math.min(1, cut * 1.8);
        let y0 = b.lp2 * 1.15;
        if (p.growl > 0) {
          b.f1l += F1 * b.f1b;
          b.f1b += F1 * (y0 - b.f1l - 0.22 * b.f1b);
          b.f2l += F2 * b.f2b;
          b.f2b += F2 * (y0 - b.f2l - 0.25 * b.f2b);
          y0 =
            y0 * (1 - 0.55 * p.growl) +
            (b.f1b * 0.75 + b.f2b * 0.6) * p.growl * rough * 1.5;
        }
        if (p.fire > 0) {
          b.r1 += (wn - b.r1) * 0.05;
          b.r2 += (b.r1 - b.r2) * 0.012;
          b.c1 += 0.021 * b.c2;
          b.c2 += 0.021 * (b.r1 - b.r2 - b.c1 - 0.12 * b.c2);
          y0 +=
            ((b.r1 - b.r2) * 1.1 + b.c2 * 0.9) *
            p.fire *
            (1.1 + 1.2 * load) *
            (0.75 + 0.25 * Math.sin(this.t * 8.5 + c));
        }
        const g = 1 + p.dirt * 7,
          y =
            Math.tanh((y0 + sub + 0.09 * p.dirt * load) * g) /
            Math.tanh(0.75 * g + 0.25);
        b.j1 += (wn * noise - b.j1) * 0.5;
        b.j2 += (b.j1 - b.j2) * 0.06;
        (c ? R : L)[i] =
          ((y * 0.62 + add) * (0.5 + 0.5 * Math.max(load, idle * 0.7)) +
            (b.j1 - b.j2 * 0.6) +
            steel) *
          0.6;
      }
      const m = (L[i] + R[i]) * 0.5;
      L[i] = m + (L[i] - m) * 0.6;
      R[i] = m + (R[i] - m) * 0.6;
    }
  }
}
