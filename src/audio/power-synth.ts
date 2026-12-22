/**
 * The building blocks of the power sounds (`specs/sound-research.md`): grains, noise, sweeps and filters.
 * Each block renders into a mono buffer at load time, so the sounds cost nothing in a frame.
 * AIDEV-NOTE: Audio only, so `Math.random`, `Math.sin` and `**` are correct here. This code allocates, so never call it
 * in a frame.
 */
export type Samples = Float32Array<ArrayBuffer>;

export type FilterType = "lowpass" | "highpass" | "bandpass";

export const rand = (min: number, max: number): number =>
  min + Math.random() * (max - min);

/** A normal random number (mean 0, deviation 1). */
export const gauss = (): number =>
  Math.sqrt(-2 * Math.log(1 - Math.random())) *
  Math.cos(2 * Math.PI * Math.random());

export const dbGain = (db: number): number => 10 ** (db / 20);

export const createSamples = (sampleRate: number, seconds: number): Samples =>
  new Float32Array(Math.max(1, Math.ceil(sampleRate * seconds)));

/** Adds `from × gain` to `into`, from `atSeconds`. */
export const mixInto = (
  into: Samples,
  from: Samples,
  sampleRate: number,
  atSeconds: number,
  gain = 1
): void => {
  const offset = Math.round(atSeconds * sampleRate);
  const end = Math.min(from.length, into.length - offset);
  for (let i = Math.max(0, -offset); i < end; i++) {
    into[offset + i] += from[i] * gain;
  }
};

/** An RBJ biquad, in place. */
export const filter = (
  samples: Samples,
  sampleRate: number,
  type: FilterType,
  hz: number,
  q = Math.SQRT1_2
): Samples => {
  const w0 = (2 * Math.PI * Math.min(hz, sampleRate * 0.45)) / sampleRate;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  let b0 = alpha;
  let b1 = 0;
  let b2 = -alpha;
  if (type !== "bandpass") {
    const sign = type === "lowpass" ? 1 : -1;
    b0 = (1 - sign * cos) / 2;
    b1 = sign * (1 - sign * cos);
    b2 = b0;
  }
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    samples[i] = y;
  }
  return samples;
};

/** `tanh(k·x) / tanh(k)`, in place. It adds harmonics, so a low layer stays audible on headphones. */
export const drive = (samples: Samples, k: number): Samples => {
  const norm = Math.tanh(k);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.tanh(k * samples[i]) / norm;
  }
  return samples;
};

/** Scales the buffer so that its peak is `db` (0 dB is 1). */
export const normalize = (samples: Samples, db = 0): Samples => {
  let peak = 0;
  for (const value of samples) peak = Math.max(peak, Math.abs(value));
  if (peak === 0) return samples;
  const gain = dbGain(db) / peak;
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  return samples;
};

/** A linear attack, then an exponential decay with the time constant `tauSeconds`. In place. */
export const envelope = (
  samples: Samples,
  sampleRate: number,
  attackSeconds: number,
  tauSeconds: number,
  delaySeconds = 0
): Samples => {
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate - delaySeconds;
    let gain = 0;
    if (t >= 0 && t < attackSeconds) gain = t / attackSeconds;
    else if (t >= attackSeconds)
      gain = Math.exp(-(t - attackSeconds) / tauSeconds);
    samples[i] *= gain;
  }
  return samples;
};

/** A level that wanders at random: a new target each `1 / hz` s, with smooth steps. Multiplies in place. */
export const wander = (
  samples: Samples,
  sampleRate: number,
  hz: number,
  depthDb: number
): Samples => {
  const step = Math.max(1, Math.round(sampleRate / hz));
  let from = rand(-1, 1);
  let to = rand(-1, 1);
  for (let i = 0; i < samples.length; i++) {
    const phase = (i % step) / step;
    if (phase === 0 && i > 0) {
      from = to;
      to = rand(-1, 1);
    }
    const share = (1 - Math.cos(Math.PI * phase)) / 2;
    samples[i] *= dbGain(depthDb * (from + (to - from) * share));
  }
  return samples;
};

/** A feedback comb filter, in place. */
export const comb = (
  samples: Samples,
  sampleRate: number,
  delaySeconds: number,
  feedback: number
): Samples => {
  const delay = Math.max(1, Math.round(delaySeconds * sampleRate));
  for (let i = delay; i < samples.length; i++) {
    samples[i] += feedback * samples[i - delay];
  }
  return samples;
};

export const whiteNoise = (sampleRate: number, seconds: number): Samples => {
  const samples = createSamples(sampleRate, seconds);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return samples;
};

/** A tone with an exponential pitch sweep from `fromHz` to `toHz` in `sweepSeconds`. */
export const sweep = (
  sampleRate: number,
  seconds: number,
  fromHz: number,
  toHz: number,
  sweepSeconds: number,
  wave: "sine" | "triangle" | "saw" | "square" = "sine"
): Samples => {
  const samples = createSamples(sampleRate, seconds);
  let phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const share = Math.min(1, i / sampleRate / sweepSeconds);
    phase += (fromHz * (toHz / fromHz) ** share) / sampleRate;
    const p = phase % 1;
    if (wave === "sine") samples[i] = Math.sin(2 * Math.PI * p);
    else if (wave === "triangle") samples[i] = 1 - 4 * Math.abs(p - 0.5);
    else if (wave === "saw") samples[i] = 2 * p - 1;
    else samples[i] = p < 0.5 ? 1 : -1;
  }
  return samples;
};

/**
 * The chirp impulse of Farnell: the cosine of a fast falling phase sweep, with a 1→0 envelope, high-passed at 300 Hz.
 * It is the "snap" of a spark.
 */
export const chirp = (
  sampleRate: number,
  decaySeconds = rand(0.0005, 0.005),
  fromHz = 7000,
  toHz = 20,
  sweepSeconds = 0.01
): Samples => {
  const samples = createSamples(sampleRate, decaySeconds);
  let phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    phase +=
      (fromHz * (toHz / fromHz) ** Math.min(1, t / sweepSeconds)) / sampleRate;
    samples[i] = Math.cos(2 * Math.PI * phase) * (1 - t / decaySeconds);
  }
  return filter(samples, sampleRate, "highpass", 300);
};

/** A short click of noise through a bandpass: one break of a spark gap. */
export const bandClick = (
  sampleRate: number,
  seconds: number,
  hz: number,
  q: number
): Samples => {
  const samples = whiteNoise(sampleRate, seconds * 4);
  const decay = Math.round(seconds * sampleRate);
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= Math.max(0, 1 - i / decay);
  }
  return filter(samples, sampleRate, "bandpass", hz, q);
};

/**
 * Calls `onEvent` at the times of a Poisson process with the rate `rate(t)` events per second, from `start` to `end`.
 * The gap between two events is at least `minGap`.
 */
export const poisson = (
  start: number,
  end: number,
  rate: (t: number) => number,
  minGap: number,
  onEvent: (t: number) => void
): void => {
  let t = start;
  for (;;) {
    t += Math.max(
      minGap,
      -Math.log(1 - Math.random()) / Math.max(0.01, rate(t))
    );
    if (t >= end) return;
    onEvent(t);
  }
};

/** A spark-gap pulse train. The interval is `1 / bps(t)` with a random change, and some pulses drop out. */
export const sparkTrain = (
  into: Samples,
  sampleRate: number,
  start: number,
  end: number,
  options: {
    bps: (t: number) => number;
    level: (t: number) => number;
    jitter: number;
    dropout: number;
    minHz: number;
    maxHz: number;
  }
): void => {
  let t = start;
  while (t < end) {
    const interval =
      Math.max(0.2, 1 + options.jitter * gauss()) / options.bps(t);
    t += interval;
    if (Math.random() < options.dropout) continue;
    const click = bandClick(
      sampleRate,
      rand(0.0003, 0.001),
      rand(options.minHz, options.maxHz),
      rand(1, 3)
    );
    mixInto(
      into,
      normalize(click),
      sampleRate,
      t,
      options.level(t) * dbGain(rand(-3, 3))
    );
  }
};
