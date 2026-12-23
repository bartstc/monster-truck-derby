// Nitro for all trucks: layer generators, sound definitions and the player. No audio files, no dependencies.
export const OFF = -40,
  SR = 44100;
export const db = (x) => 10 ** (x / 20);
const rng = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const TAU = Math.PI * 2,
  len = (s) => Math.floor(s * SR),
  st = (s) => [new Float32Array(len(s)), new Float32Array(len(s))];
const uni = (r, a, b) => a + (b - a) * r(),
  expo = (r, m) => -m * Math.log(1 - r()),
  logu = (r, a, b) => a * (b / a) ** r();
const power = (r, a = 1.6, c = 12) => Math.min(c, (1 - r()) ** (-1 / a));
function filt(x, type, f, q = 0.707) {
  // RBJ biquad. f: number or function of seconds
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0,
    b0,
    b1,
    b2,
    a1,
    a2;
  const set = (fr) => {
    const w = (TAU * Math.min(fr, SR * 0.45)) / SR,
      c = Math.cos(w),
      al = Math.sin(w) / (2 * q),
      a0 = 1 + al;
    if (type === "lp") {
      b0 = b2 = (1 - c) / 2 / a0;
      b1 = (1 - c) / a0;
    } else if (type === "hp") {
      b0 = b2 = (1 + c) / 2 / a0;
      b1 = -(1 + c) / a0;
    } else {
      b0 = al / a0;
      b1 = 0;
      b2 = -b0;
    }
    a1 = (-2 * c) / a0;
    a2 = (1 - al) / a0;
  };
  const fn = typeof f === "function";
  if (!fn) set(f);
  for (let i = 0; i < x.length; i++) {
    if (fn && !(i & 31)) set(f(i / SR));
    const v = x[i],
      y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
  return x;
}
const noise = (r, n) => Float32Array.from({ length: n }, () => r() * 2 - 1);
const env = (x, f) => {
  for (let i = 0; i < x.length; i++) x[i] *= f(i / SR);
  return x;
};
const both = (s, f) => {
  const o = st(s);
  for (let c = 0; c < 2; c++) o[c].set(f(o[c].length, c));
  return o;
};
const mono = (s, f) => {
  const x = f(len(s));
  return [x, x.slice()];
};
const shape = (o, g) => {
  let p = 1e-9;
  for (const c of o) for (const v of c) p = Math.max(p, Math.abs(v));
  for (const c of o)
    for (let i = 0; i < c.length; i++) c[i] = Math.tanh((c[i] / p) * g);
  return o;
};
/** Slow random curve between a and b, one new value each `step` seconds. */
const wander = (r, s, step, a, b) => {
  const v = Array.from({ length: Math.ceil(s / step) + 2 }, () => uni(r, a, b));
  return (t) => {
    const k = t / step,
      i = Math.floor(k),
      f = k - i,
      g = f * f * (3 - 2 * f);
    return v[i] * (1 - g) + v[i + 1] * g;
  };
};
function put(o, g, at, pan, a, wrap) {
  const i0 = len(at),
    n = o[0].length,
    l = Math.cos(((pan + 1) * Math.PI) / 4) * a,
    rr = Math.sin(((pan + 1) * Math.PI) / 4) * a;
  for (let i = 0; i < g.length; i++) {
    let j = i0 + i;
    if (j >= n) {
      if (!wrap) break;
      j %= n;
    }
    o[0][j] += g[i] * l;
    o[1][j] += g[i] * rr;
  }
}
/** One small metal or stone event: short random modes and a noise burst. New modes each time, so no note repeats. */
function grain(r, lo, hi, t60, modes = 10, nz = 0.6) {
  const n = len(Math.min(0.5, t60 * 1.3)) + 32,
    o = new Float32Array(n);
  for (let m = 0; m < modes; m++) {
    const f = logu(r, lo, hi),
      d = Math.exp(-6.9 / (t60 * (lo / f) ** 0.35 * uni(r, 0.5, 1.2) * SR)),
      w = 2 * Math.cos((TAU * f) / SR) * d,
      a =
        ((f / lo) ** -0.45 * (r() + r() + r() - 1.5) * 1.6) / Math.sqrt(modes);
    let y1 = 0,
      y2 = 0;
    for (let i = 0; i < n; i++) {
      const y = (i ? 0 : a * Math.sin((TAU * f) / SR)) + w * y1 - d * d * y2;
      y2 = y1;
      y1 = y;
      o[i] += y;
    }
  }
  let l = 0,
    h = 0;
  const kl = 1 - Math.exp((-TAU * hi) / SR),
    kh = 1 - Math.exp((-TAU * lo) / SR),
    d = Math.exp(-6.9 / (t60 * 0.6 * SR));
  let e = nz;
  for (let i = 0; i < n; i++) {
    l += (r() * 2 - 1 - l) * kl;
    h += (l - h) * kh;
    o[i] += (l - h) * e;
    e *= d;
    if (i < 24) o[i] *= i / 24;
  }
  return o;
}
/** Makes a loop: the end is crossfaded into the start. */
function loop(s, make, fade = 0.3) {
  const o = make(s + fade),
    n = len(s),
    k = len(fade);
  return o.map((x) => {
    const y = x.slice(0, n);
    for (let i = 0; i < k; i++) {
      const a = ((i / k) * Math.PI) / 2;
      y[i] = x[i] * Math.sin(a) + x[n + i] * Math.cos(a);
    }
    return y;
  });
}
const grains = (r, s, rate, f, wrap = true) => {
  const o = st(s);
  for (let t = expo(r, 1 / rate); t < s; t += expo(r, 1 / rate)) {
    const [g, a, p] = f(t);
    put(o, g, t, p ?? uni(r, -0.8, 0.8), a, wrap);
  }
  return o;
};
/** Stick-slip: rubber or metal that grabs and slips. A rough pulse train, not a clean tone. */
function stick(r, s, freq, k, rough) {
  const n = len(s),
    o = new Float32Array(n);
  let ph = 0,
    a = 1,
    j = 0,
    jt = 0;
  for (let i = 0; i < n; i++) {
    if (!(i % 64)) jt = (r() * 2 - 1) * rough;
    j += (jt - j) * 0.02;
    ph += (freq(i / SR) * (1 + j)) / SR;
    if (ph >= 1) {
      ph -= 1;
      a = 1 - rough * 1.6 * r();
    }
    o[i] = (Math.exp(k * (Math.cos(TAU * ph) - 1)) - 0.25) * a;
  }
  return filt(o, "hp", 60);
}
const sweep = (s, f0, f1, tf, td) =>
  mono(s, (n) => {
    let p = 0;
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      p += (f1 + (f0 - f1) * Math.exp(-t / tf)) / SR;
      x[i] =
        Math.tanh(Math.sin(TAU * p) * 2.6) *
        Math.exp(-t / td) *
        Math.min(1, i / 60);
    }
    return x;
  });
const roarLoop = (r, lo, hi, flick, step, g = 2) =>
  shape(
    loop(3, (s) => {
      const w = wander(r, s, step, 1 - flick, 1);
      return both(s, (n) =>
        env(filt(filt(noise(r, n), "lp", hi), "hp", lo), (t) => w(t))
      );
    }),
    g
  );
const scatter = (r, s, n, spread, lo, t60, late = 0.02) => {
  const o = st(s);
  for (let i = 0; i < n; i++) {
    const at = late + expo(r, spread),
      l = lo * uni(r, 0.7, 2.2);
    if (at < s - 0.05)
      put(
        o,
        grain(r, l, l * 7, t60 * uni(r, 0.5, 1.3)),
        at,
        uni(r, -0.9, 0.9),
        power(r) * Math.exp(-at / (spread * 2.2))
      );
  }
  return shape(o, 2.2);
};
const puff = (r, s, lo, hi, a, d) =>
  shape(
    both(s, (n) =>
      env(
        filt(
          filt(noise(r, n), "hp", lo),
          "lp",
          (t) => hi * (0.35 + 0.65 * Math.exp(-t / d))
        ),
        (t) => Math.min(1, t / a) * Math.exp(-t / d)
      )
    ),
    1.6
  );
const pops = (r, s, list) => {
  const o = st(s);
  for (const [at, a, f] of list) {
    const n = len(0.16),
      x = env(
        filt(noise(r, n), "lp", f),
        (t) => Math.min(1, t / 0.0006) * Math.exp(-t / 0.018)
      );
    let p = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      p += (70 + 160 * Math.exp(-t / 0.012)) / SR;
      x[i] = Math.tanh(
        x[i] * 5 + 1.5 * Math.sin(TAU * p) * Math.exp(-t / 0.035)
      );
    }
    put(o, x, at, uni(r, -0.4, 0.4), a);
  }
  return shape(o, 2);
};

// when: start = one shot at the hit; hold = loop while active; end = one shot at release
const S = (name, info, when, make, attack) => ({
  name,
  info,
  when,
  make,
  attack,
});
const recShot = S("Your recording", "load one below", "start", null),
  recHold = S("Your recording", "load one below", "hold", null);
export const SOUNDS = {
  nitro: {
    title: "Nitro",
    key: "n",
    hold: true,
    loud: -15,
    force: "Boost",
    layers: {
      whoomp: S("Whoomp", "the gas catches fire", "start", (r) => {
        const a = sweep(0.8, 210, 52, 0.09, 0.17),
          b = both(0.8, (n) =>
            env(
              filt(
                noise(r, n),
                "lp",
                (t) => 200 + 3200 * Math.min(1, t / 0.05) * Math.exp(-t / 0.12)
              ),
              (t) => Math.min(1, t / 0.02) * Math.exp(-t / 0.16)
            )
          );
        return shape(
          a.map((x, c) => x.map((v, i) => v * 0.6 + b[c][i] * 4)),
          2
        );
      }),
      bang: S("Bang", "sharp kick at the start", "start", (r) =>
        pops(r, 0.4, [
          [0, 1, 5200],
          [0.045, 0.5, 3000],
        ])
      ),
      roar: S(
        "Fire roar",
        "80 to 700 Hz, the power",
        "hold",
        (r) => roarLoop(r, 80, 700, 0.55, 0.035, 2.6),
        0.08
      ),
      jet: S(
        "Jet",
        "900 Hz to 6 kHz, the pressure",
        "hold",
        (r) => roarLoop(r, 900, 6000, 0.35, 0.02, 1.8),
        0.05
      ),
      flutter: S(
        "Flutter",
        "flames that beat",
        "hold",
        (r) =>
          shape(
            loop(3, (s) => {
              const p = stick(r, s, wander(r, s, 0.3, 24, 34), 2.2, 0.5);
              return both(s, (n) => {
                const x = filt(noise(r, n), "lp", 1500);
                for (let i = 0; i < n; i++)
                  x[i] = x[i] * Math.max(0, p[i] + 0.2) + p[i] * 0.12;
                return x;
              });
            }),
            3
          ),
        0.06
      ),
      whistle: S(
        "Gas whistle",
        "thin and high, use a little",
        "hold",
        (r) =>
          shape(
            loop(3, (s) => {
              const w = wander(r, s, 0.4, 2300, 2700);
              return both(s, (n) =>
                filt(filt(noise(r, n), "bp", w, 14), "bp", w, 9)
              );
            }),
            1.5
          ),
        0.15
      ),
      rumble: S(
        "Rumble",
        "35 to 90 Hz",
        "hold",
        (r) => roarLoop(r, 32, 90, 0.4, 0.08, 1.8),
        0.1
      ),
      tail: S("Cut-off", "pops and gas at the end", "end", (r) => {
        const a = pops(r, 0.7, [
            [0.03, 1, 3800],
            [0.11, 0.7, 2600],
            [0.24, 0.5, 2200],
            [0.31, 0.3, 1800],
          ]),
          b = puff(r, 0.7, 700, 6000, 0.01, 0.13);
        return a.map((x, c) => x.map((v, i) => v * 0.7 + b[c][i] * 0.35));
      }),
      // Extra layers, one group per truck.
      zap: S("Electric snap", "the coils fire", "start", (r) => {
        const o = scatter(r, 0.35, 34, 0.03, 1500, 0.012, 0),
          b = both(0.35, (n) => {
            const x = stick(r, 0.35, (t) => 190 - 200 * t, 7, 0.8);
            for (let i = 0; i < n; i++) x[i] = x[i] * Math.exp(-i / SR / 0.05);
            return filt(x, "bp", 1900, 0.8);
          });
        return shape(
          o.map((x, c) => x.map((v, i) => v * 0.7 + b[c][i] * 0.8)),
          2.5
        );
      }),
      coil: S(
        "Coil tear",
        "1 to 3 kHz, electric",
        "hold",
        (r) =>
          shape(
            loop(3, (s) => {
              const w = wander(r, s, 0.04, 0.15, 1);
              return both(s, () =>
                env(
                  filt(
                    stick(r, s, wander(r, s, 0.12, 96, 124), 11, 0.55),
                    "bp",
                    1750,
                    0.9
                  ),
                  w
                )
              );
            }),
            2.6
          ),
        0.03
      ),
      cough: S(
        "Coughing",
        "the burn stops and starts",
        "hold",
        (r) => {
          const l = [];
          let t = 0.02;
          while (t < 2.8) {
            l.push([t, uni(r, 0.4, 1), uni(r, 900, 3200)]);
            t += uni(r, 0.06, 0.26);
          }
          return pops(r, 3, l);
        },
        0.01
      ),
      surge: S(
        "Turbine surge",
        "700 Hz to 2 kHz, unsteady",
        "hold",
        (r) =>
          shape(
            loop(3, (s) => {
              const w = wander(r, s, 0.17, 720, 1250),
                a = wander(r, s, 0.09, 0.25, 1);
              return both(s, (n) => {
                let p = 0;
                const x = filt(noise(r, n), "bp", (t) => w(t) * 1.5, 5);
                for (let i = 0; i < n; i++) {
                  const t = i / SR;
                  p += w(t) / SR;
                  x[i] =
                    (x[i] * 1.6 +
                      0.4 * Math.sin(TAU * p) +
                      0.25 * Math.sin(TAU * p * 2.31)) *
                    a(t);
                }
                return x;
              });
            }),
            1.8
          ),
        0.25
      ),
      chain: S(
        "Loose chain",
        "scrap that shakes",
        "hold",
        (r) =>
          shape(
            grains(r, 3, 26, () => {
              const l = logu(r, 700, 1700);
              return [
                grain(r, l, l * 4, uni(r, 0.02, 0.06), 7, 0.3),
                power(r, 1.8, 5),
              ];
            }),
            2.2
          ),
        0.02
      ),
      cold: S(
        "Cold gas",
        "2.5 to 9 kHz, smooth",
        "hold",
        (r) => roarLoop(r, 2600, 9000, 0.12, 0.3, 1.2),
        0.12
      ),
      glide: S(
        "Glass wind",
        "400 to 900 Hz, hollow",
        "hold",
        (r) =>
          shape(
            loop(3, (s) => {
              const w = wander(r, s, 0.8, 430, 560);
              return both(s, (n) => {
                const x = noise(r, n),
                  a = filt(x.slice(), "bp", w, 13),
                  b = filt(x, "bp", (t) => w(t) * 1.62, 15);
                return a.map((v, i) => v + b[i] * 0.7);
              });
            }),
            1.5
          ),
        0.2
      ),
      freeze: S("Ice ticks", "short, dry, at the end", "end", (r) =>
        scatter(r, 0.6, 46, 0.09, 1900, 0.014, 0.01)
      ),
      trunk: S("Trunk blast", "150 to 1200 Hz, a call", "start", (r) => {
        const s = 0.75,
          f = (t) =>
            150 +
            175 * Math.min(1, t / 0.16) -
            (70 * Math.max(0, t - 0.3)) / 0.45;
        return shape(
          both(s, () => {
            const x = stick(r, s, f, 7, 0.3),
              a = filt(x.slice(), "bp", 470, 1.6),
              b = filt(x, "bp", 1050, 2.2);
            return env(
              a.map((v, i) => v + b[i] * 0.8),
              (t) => Math.min(1, t / 0.05) * Math.min(1, (s - t) / 0.25)
            );
          }),
          3
        );
      }),
      bellow: S(
        "Animal bellow",
        "90 to 700 Hz, throat",
        "hold",
        (r) =>
          shape(
            loop(3, (s) => {
              const f = wander(r, s, 0.4, 78, 104),
                m = wander(r, s, 0.35, 260, 430);
              return both(s, () => {
                const x = stick(r, s, f, 6, 0.55),
                  a = filt(x.slice(), "bp", m, 1.8),
                  b = filt(x, "bp", (t) => m(t) * 2.2, 2.4);
                return a.map((v, i) => v + b[i] * 0.6);
              });
            }),
            2.8
          ),
        0.12
      ),
      stomp: S(
        "Stomps",
        "heavy beats, five a second",
        "hold",
        (r) => {
          const o = st(3);
          for (let k = 0; k < 15; k++) {
            const g = new Float32Array(len(0.18));
            let p = 0;
            for (let i = 0; i < g.length; i++) {
              const t = i / SR;
              p += (52 + 60 * Math.exp(-t / 0.02)) / SR;
              g[i] =
                Math.tanh(2 * Math.sin(TAU * p)) *
                Math.exp(-t / 0.055) *
                Math.min(1, i / 60);
            }
            put(o, g, k * 0.2, 0, k % 2 ? 0.72 : 1, true);
          }
          return o;
        },
        0.01
      ),
      chimney: S(
        "Chimney howl",
        "110 to 330 Hz, hollow furnace",
        "hold",
        (r) =>
          shape(
            loop(3, (s) => {
              const w = wander(r, s, 0.5, 104, 118);
              return both(s, (n) => {
                const x = filt(noise(r, n), "lp", 1500),
                  o = new Float32Array(n);
                for (const [m, g] of [
                  [1, 1],
                  [2, 0.9],
                  [3, 0.7],
                  [5, 0.35],
                ]) {
                  const y = filt(x.slice(), "bp", (t) => w(t) * m, 16);
                  for (let i = 0; i < n; i++) o[i] += y[i] * g;
                }
                return o;
              });
            }),
            2
          ),
        0.18
      ),
      bellows: S(
        "Forge bellows",
        "pressure that pumps",
        "hold",
        (r) =>
          shape(
            both(3, (n, c) => {
              const x = filt(filt(noise(r, n), "lp", 620), "hp", 90);
              for (let i = 0; i < n; i++) {
                const q = ((i / SR) * 4) % 1;
                x[i] *=
                  0.12 +
                  Math.min(1, q / 0.3) * Math.exp(-Math.max(0, q - 0.3) / 0.28);
              }
              return x;
            }),
            2.4
          ),
        0.08
      ),
      spool: S("Turbo spool", "a whistle that climbs", "start", (r) =>
        mono(1, (n) => {
          const x = new Float32Array(n);
          let p = 0;
          for (let i = 0; i < n; i++) {
            const t = i / SR;
            p += (1100 + 2900 * (1 - Math.exp(-t / 0.3))) / SR;
            x[i] =
              (Math.sin(TAU * p) + 0.25 * (r() * 2 - 1)) *
              Math.min(1, t / 0.25) *
              Math.min(1, (1 - t) / 0.35);
          }
          return x;
        })
      ),
      sand: S(
        "Sand blast",
        "400 Hz to 3 kHz, soft",
        "hold",
        (r) => roarLoop(r, 420, 2600, 0.3, 0.12, 1.3),
        0.25
      ),
      vent: S("Blow-off", "pressure let go: psshh", "end", (r) => {
        const o = puff(r, 0.7, 1100, 7500, 0.006, 0.12);
        return o.map((x) =>
          env(x, (t) => 0.65 + 0.35 * Math.sin(TAU * 26 * t))
        );
      }),
      scream: S(
        "Blower scream",
        "900 Hz to 4 kHz",
        "hold",
        (r) =>
          shape(
            loop(3, (s) => {
              const w = wander(r, s, 0.4, 930, 1010);
              return both(s, (n) => {
                const x = new Float32Array(n);
                let p = 0;
                for (let i = 0; i < n; i++) {
                  const t = i / SR;
                  p += w(t) / SR;
                  const a = TAU * p;
                  x[i] =
                    (Math.sin(a) +
                      0.6 * Math.sin(2 * a) +
                      0.45 * Math.sin(3 * a) +
                      0.2 * Math.sin(1.5 * a)) *
                    (0.75 + 0.25 * Math.sin(TAU * 62 * t));
                }
                return x;
              });
            }),
            1.4
          ),
        0.2
      ),
      whip: S("Zip", "very fast, thin", "start", (r) =>
        shape(
          both(0.3, (n) =>
            env(
              filt(
                noise(r, n),
                "bp",
                (t) => 900 + 6500 * Math.min(1, t / 0.11),
                1.6
              ),
              (t) =>
                Math.min(1, t / 0.03) * Math.exp(-Math.max(0, t - 0.06) / 0.045)
            )
          ),
          1.6
        )
      ),
      wasp: S(
        "Wasp buzz",
        "230 Hz with sharp edges",
        "hold",
        (r) =>
          shape(
            loop(3, (s) =>
              both(s, (n, c) => {
                const x = stick(
                    r,
                    s,
                    wander(r, s, 0.09, 222 + c * 5, 250 + c * 5),
                    14,
                    0.14
                  ),
                  y = filt(x.slice(), "bp", 2300, 0.9);
                return filt(x, "hp", 200).map((v, i) => v * 0.45 + y[i]);
              })
            ),
            2
          ),
        0.03
      ),
      hammer: S(
        "Air hammer",
        "steel piston, nine a second",
        "hold",
        (r) => {
          const o = st(3);
          for (let k = 0; k < 27; k++) {
            const at = k / 9 + uni(r, 0, 0.004),
              g = new Float32Array(len(0.1));
            let p = 0;
            for (let i = 0; i < g.length; i++) {
              const t = i / SR;
              p += (82 + 120 * Math.exp(-t / 0.008)) / SR;
              g[i] = Math.tanh(2.4 * Math.sin(TAU * p)) * Math.exp(-t / 0.028);
            }
            put(o, g, at, 0, 1, true);
            put(
              o,
              grain(r, 480, 3600, 0.035, 9, 0.9),
              at,
              uni(r, -0.4, 0.4),
              1.5,
              true
            );
            put(
              o,
              puff(r, 0.07, 1500, 7000, 0.01, 0.018)[0],
              at + 0.045,
              0.2,
              0.3,
              true
            );
          }
          return shape(o, 2.2);
        },
        0.01
      ),
      valve: S("Relief valve", "hydraulics let go", "end", (r) => {
        const o = puff(r, 0.8, 700, 4200, 0.02, 0.16),
          w = stick(r, 0.8, (t) => 520 - 300 * t, 3, 0.15);
        return shape(
          o.map((x) =>
            x.map((v, i) => v + 0.35 * w[i] * Math.exp(-i / SR / 0.13))
          ),
          1.8
        );
      }),
      spit: S(
        "Six-pipe spit",
        "six quick shots, left and right",
        "start",
        (r) => {
          const o = st(0.6);
          for (let k = 0; k < 6; k++) {
            const g = pops(r, 0.2, [[0, 1, 3000 + 700 * k]])[0];
            put(o, g, k * 0.042, k % 2 ? 0.75 : -0.75, 0.6 + 0.08 * k);
          }
          return shape(o, 2.2);
        }
      ),
      rasp: S(
        "Rasp",
        "500 Hz to 3 kHz, torn",
        "hold",
        (r) =>
          shape(
            loop(3, (s) => {
              const p = stick(r, s, wander(r, s, 0.2, 66, 84), 5, 0.4);
              return both(s, (n) => {
                const x = filt(filt(noise(r, n), "hp", 480), "lp", 3000);
                for (let i = 0; i < n; i++)
                  x[i] = x[i] * Math.max(0.03, p[i] + 0.2) * 1.4;
                return x;
              });
            }),
            3
          ),
        0.02
      ),
      recording: recHold,
    },
    pads: [],
  },
};
const seedOf = (s) => {
  let h = 7;
  for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  return h;
};
/** Raw samples of one layer: [left, right]. Works in Node too. */
export function renderLayer(sound, layer, variant = 0) {
  const o = SOUNDS[sound].layers[layer].make(
    rng(seedOf(sound + layer) + variant * 7919)
  );
  let p = 1e-9;
  for (const c of o) for (const v of c) p = Math.max(p, Math.abs(v));
  const shot = SOUNDS[sound].layers[layer].when !== "hold",
    k = 1200;
  for (const c of o)
    for (let i = 0; i < c.length; i++)
      c[i] *= (0.9 / p) * (shot ? Math.min(1, (c.length - i) / k) : 1);
  return o;
}
const curve = Float32Array.from({ length: 2049 }, (_, i) =>
  Math.tanh((i / 1024 - 1) * 4)
);
/** Starts a sound. Returns { stop(time), force(0..1) }. bufs: { layer: AudioBuffer }. trim: linear gain from matchTrim(). */
export function startSound(
  ctx,
  dest,
  sound,
  recipe,
  bufs,
  { at = ctx.currentTime, trim = 1, force = 0.7 } = {}
) {
  const def = SOUNDS[sound],
    sum = ctx.createGain(),
    sh = ctx.createWaveShaper(),
    lp = ctx.createBiquadFilter(),
    out = ctx.createGain(),
    live = [],
    rate = 2 ** (recipe.pitch / 12);
  sum.gain.value = db(recipe.drive) / 4;
  sh.curve = curve;
  sh.oversample = "2x";
  lp.type = "lowpass";
  lp.Q.value = 0.5;
  sum.connect(sh).connect(lp).connect(out).connect(dest);
  const F = (f) =>
    def.hold
      ? {
          g: trim * db(-9 * (1 - f)),
          c: 1400 * 12 ** f,
          r: rate * (0.9 + 0.15 * f),
        }
      : { g: trim, c: 20000, r: rate };
  const f0 = F(force);
  out.gain.value = f0.g;
  lp.frequency.value = f0.c;
  const go = (n, t) => {
    const l = def.layers[n],
      lv = recipe.levels[n] ?? OFF;
    if (!bufs[n] || lv <= OFF) return;
    const s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = bufs[n];
    s.playbackRate.value = f0.r;
    s.connect(g).connect(sum);
    if (l.when === "hold") {
      s.loop = true;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(db(lv), t + (l.attack ?? 0.05));
      live.push([s, g]);
      s.start(t, Math.random() * s.buffer.duration);
    } else {
      g.gain.value = db(lv);
      s.start(t);
    }
    return s;
  };
  for (const n in def.layers) if (def.layers[n].when !== "end") go(n, at);
  let done = false;
  return {
    force(f, t = ctx.currentTime) {
      if (done) return;
      const k = F(f);
      out.gain.setTargetAtTime(k.g, t, 0.04);
      lp.frequency.setTargetAtTime(k.c, t, 0.04);
      for (const [s] of live) s.playbackRate.setTargetAtTime(k.r, t, 0.05);
    },
    stop(t = ctx.currentTime) {
      if (done) return;
      done = true;
      for (const [s, g] of live) {
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(0, t, 0.045);
        s.stop(t + 0.4);
      }
      if (def.hold) {
        out.gain.setTargetAtTime(trim, t, 0.02);
        lp.frequency.setTargetAtTime(20000, t, 0.02);
      }
      for (const n in def.layers)
        if (def.layers[n].when === "end") go(n, t + 0.01);
    },
  };
}
/** Highest 400 ms loudness, K-weighted (LUFS momentary). */
export async function loudness(buf) {
  const o = new OfflineAudioContext(2, buf.length + 20000, buf.sampleRate),
    s = o.createBufferSource(),
    a = o.createBiquadFilter(),
    b = o.createBiquadFilter();
  a.type = "highshelf";
  a.frequency.value = 1500;
  a.gain.value = 4;
  b.type = "highpass";
  b.frequency.value = 38;
  b.Q.value = -6;
  s.buffer = buf;
  s.connect(a).connect(b).connect(o.destination);
  s.start();
  const r = await o.startRendering(),
    h = Math.floor(buf.sampleRate / 50),
    e = [];
  let best = 1e-12,
    sum = 0;
  for (let i = 0; i + h <= r.length; i += h) {
    let q = 0;
    for (let c = 0; c < 2; c++) {
      const d = r.getChannelData(c);
      for (let j = i; j < i + h; j++) q += d[j] * d[j];
    }
    e.push(q / h);
  }
  e.forEach((v, i) => {
    sum += v;
    if (i >= 20) sum -= e[i - 20];
    best = Math.max(best, sum / 20);
  });
  return -0.691 + 10 * Math.log10(best);
}
/** Gain that puts a recipe at the target loudness of its sound, so pads compare fairly. */
export async function matchTrim(sound, recipe, bufs) {
  const def = SOUNDS[sound],
    o = new OfflineAudioContext(2, SR * (def.hold ? 1.6 : 2), SR),
    v = startSound(o, o.destination, sound, recipe, bufs, { at: 0, force: 1 });
  if (def.hold) v.stop(1.1);
  const r = await o.startRendering();
  let p = 1e-6;
  for (let c = 0; c < 2; c++)
    for (const x of r.getChannelData(c)) p = Math.max(p, Math.abs(x));
  return Math.min(db(def.loud - (await loudness(r))), 0.95 / p);
}
