import {
  recipeOf,
  type PowerRecipe,
  type PowerSoundTuning,
} from "./power-sound";
import {
  along,
  bandClick,
  createSamples,
  dbGain,
  envelope,
  fadeOut,
  filter,
  mixInto,
  normalize,
  poisson,
  rand,
  type Samples,
  sweepFilter,
  thump,
  wander,
  whiteNoise,
} from "./power-synth";

/** Adds the crackle of a fire to `into`: clicks of 5–29 ms in the band `hz`, at `rate(t)` per second. */
export const addCrackle = (
  into: Samples,
  sampleRate: number,
  start: number,
  end: number,
  hz: readonly [number, number],
  rate: (t: number) => number,
  db: number
): void =>
  poisson(start, end, rate, 0.005, (t) => {
    const click = bandClick(
      sampleRate,
      rand(0.005, 0.029),
      rand(hz[0], hz[1]),
      rand(1, 3)
    );
    mixInto(into, normalize(click), sampleRate, t, dbGain(db + rand(-6, 0)));
  });

/** The jet of the burner: noise whose center rises from 1.4 to 2.2 kHz. In the last 1 s it cuts at 8, then 14 Hz. */
const jet = (sampleRate: number, seconds: number): Samples => {
  const samples = normalize(
    sweepFilter(
      whiteNoise(sampleRate, seconds),
      sampleRate,
      "bandpass",
      1400,
      2200,
      seconds,
      1.2
    )
  );
  const from = seconds - 1;
  for (let i = Math.round(from * sampleRate); i < samples.length; i++) {
    const t = i / sampleRate - from;
    const wave = Math.sin(2 * Math.PI * (t < 0.5 ? 8 : 14) * t);
    // The steep sine is a cut with soft edges, so it does not click.
    samples[i] *= 0.55 + 0.45 * Math.tanh(4 * wave);
  }
  return samples;
};

/** Ignite: a roar, a burner jet, a crackle (18 per s, 18 → 40 in the last 1 s) and a hiss. It grows 3 dB. */
const renderLoop = (sampleRate: number, seconds: number): Samples => {
  const samples = createSamples(sampleRate, seconds);
  const roar = filter(
    whiteNoise(sampleRate, seconds),
    sampleRate,
    "bandpass",
    420,
    0.9
  );
  wander(normalize(roar), sampleRate, rand(3, 6), 3);
  mixInto(samples, roar, sampleRate, 0, dbGain(-6));
  mixInto(samples, jet(sampleRate, seconds), sampleRate, 0, dbGain(-8));
  const hiss = whiteNoise(sampleRate, seconds);
  filter(hiss, sampleRate, "highpass", 5000);
  filter(hiss, sampleRate, "lowpass", 10000);
  mixInto(samples, normalize(hiss), sampleRate, 0, dbGain(-16));
  addCrackle(
    samples,
    sampleRate,
    0.01,
    seconds - 0.03,
    [1500, 8000],
    (t) => along([18, 40], t - (seconds - 1)),
    -3
  );
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    samples[i] *= dbGain(along([-3, 0], t / seconds)) * Math.min(1, t / 0.03);
  }
  return samples;
};

/** A new fire: a whoomph (noise at 300 → 1400 → 250 Hz), a thump at 70 → 45 Hz and a tail of crackle. */
const renderStrike = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 0.7);
  // Two sweeps overlap, because a filter sweeps in one direction only.
  const rise = sweepFilter(
    whiteNoise(sampleRate, 0.2),
    sampleRate,
    "bandpass",
    300,
    1400,
    0.12,
    1
  );
  mixInto(
    samples,
    envelope(normalize(rise), sampleRate, 0.025, 0.06),
    sampleRate,
    0
  );
  const fall = sweepFilter(
    whiteNoise(sampleRate, 0.27),
    sampleRate,
    "bandpass",
    1400,
    250,
    0.23,
    1
  );
  mixInto(
    samples,
    fadeOut(
      envelope(normalize(fall), sampleRate, 0.04, 0.12),
      sampleRate,
      0.05
    ),
    sampleRate,
    0.08
  );
  mixInto(
    samples,
    thump(sampleRate, 70, 45, 0.15, 0.005, 0.05),
    sampleRate,
    0,
    dbGain(-5)
  );
  addCrackle(
    samples,
    sampleRate,
    0.1,
    0.67,
    [2000, 8000],
    (t) => along([50, 10], (t - 0.1) / 0.6),
    -8
  );
  return samples;
};

/** Ignite: the loop plays in the active time, and a punch does not stop it. The strike layer plays at each new fire. */
export const igniteRecipe = (
  tuning: Readonly<PowerSoundTuning>,
  seconds: number
): PowerRecipe =>
  recipeOf(
    tuning,
    (rate) =>
      fadeOut(
        normalize(renderLoop(rate, seconds), tuning.loopPeakDb),
        rate,
        tuning.fadeSeconds
      ),
    (rate) =>
      fadeOut(normalize(renderStrike(rate), tuning.strikePeakDb), rate, 0.05)
  );
