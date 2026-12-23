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
  drive,
  envelope,
  fadeOut,
  filter,
  mixInto,
  normalize,
  poisson,
  rand,
  type Samples,
  thump,
  wander,
  whiteNoise,
} from "./power-synth";

/** One ice crackle: a click of 0.5–3 ms in the band 2–9 kHz. */
const crackle = (sampleRate: number): Samples =>
  normalize(
    bandClick(sampleRate, rand(0.0005, 0.003), rand(2000, 9000), rand(1, 3))
  );

/** A creak: stick-slip pulses at 25–60 Hz through two resonators at 500 and 1200 Hz. */
const creak = (sampleRate: number): Samples => {
  const seconds = rand(0.15, 0.4);
  const pulses = createSamples(sampleRate, seconds);
  const hz = rand(25, 60);
  for (let t = 0; t < seconds; t += (1 + rand(-0.2, 0.2)) / hz) {
    pulses[Math.round(t * sampleRate)] = rand(0.5, 1);
  }
  const low = filter(pulses.slice(), sampleRate, "bandpass", 500, 6);
  const high = filter(pulses, sampleRate, "bandpass", 1200, 6);
  for (let i = 0; i < low.length; i++) {
    low[i] = (low[i] + high[i]) * Math.sin((Math.PI * i) / low.length);
  }
  return normalize(low);
};

/** Cryo Mode: cold airflow, small cracks (1.5 → 2.5 per s, doubled in the last 1 s) and a creak each 1.5–3 s. */
const renderLoop = (sampleRate: number, seconds: number): Samples => {
  const samples = filter(
    whiteNoise(sampleRate, seconds),
    sampleRate,
    "bandpass",
    1400,
    0.5
  );
  wander(normalize(samples), sampleRate, 0.25, 3);
  for (let i = 0; i < samples.length; i++) {
    samples[i] *=
      dbGain(along([-4, -2], i / samples.length)) *
      Math.min(1, i / sampleRate / 0.1);
  }
  const last = (t: number): number => (t > seconds - 1 ? 2 : 1);
  poisson(
    0.05,
    seconds,
    (t) => along([1.5, 2.5], t / seconds) * last(t),
    0.05,
    (t) => {
      const count = Math.round(rand(1, 4));
      for (let n = 0; n < count; n++) {
        mixInto(
          samples,
          crackle(sampleRate),
          sampleRate,
          t + rand(0, 0.02),
          dbGain(rand(-14, -8))
        );
      }
    }
  );
  for (let t = rand(0.3, 1); t < seconds - 0.4; t += rand(1.5, 3)) {
    mixInto(samples, creak(sampleRate), sampleRate, t, dbGain(-8));
  }
  return samples;
};

/** The resonances of a thick block of ice. They are not in tune, and they are low, so the crack is thick. */
const ICE_HZ = [240, 410, 730, 1250];

/** One break of thick ice: a hard click through the resonances of the block. */
const iceBreak = (sampleRate: number, pitch: number): Samples => {
  const samples = createSamples(sampleRate, 0.25);
  const click = whiteNoise(sampleRate, 0.25);
  envelope(click, sampleRate, 0.0005, 0.012);
  ICE_HZ.forEach((hz, i) => {
    const part = normalize(
      filter(click.slice(), sampleRate, "bandpass", hz * pitch, 5)
    );
    mixInto(samples, part, sampleRate, 0, dbGain(-2 * i));
  });
  return normalize(samples);
};

/** Shatter: a deep hit and one loud crack, then lower breaks as the pieces come off. */
const renderShatter = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 0.7);
  mixInto(
    samples,
    thump(sampleRate, 150, 48, 0.07, 0.001, 0.11),
    sampleRate,
    0
  );
  mixInto(samples, iceBreak(sampleRate, rand(0.9, 1.1)), sampleRate, 0);
  const snap = normalize(bandClick(sampleRate, 0.008, rand(1800, 2600), 0.8));
  mixInto(samples, snap, sampleRate, 0, dbGain(-3));
  let level = -4;
  for (let t = rand(0.03, 0.05); t < 0.4; t += rand(0.03, 0.09)) {
    const piece = iceBreak(sampleRate, rand(0.8, 1.7));
    mixInto(samples, piece, sampleRate, t, dbGain(level));
    level -= rand(1, 3);
  }
  return samples;
};

/**
 * Cryo Mode: the loop plays while the mode is active. A punch plays only the normal crash. The extra layer is the crack
 * of Shatter.
 */
export const cryoRecipe = (
  tuning: Readonly<PowerSoundTuning>,
  seconds: number
): PowerRecipe => ({
  ...recipeOf(tuning, (rate) =>
    fadeOut(normalize(renderLoop(rate, seconds), tuning.loopPeakDb), rate, 0.03)
  ),
  renderExtra: (rate) =>
    fadeOut(
      normalize(
        drive(normalize(renderShatter(rate)), 2.5),
        tuning.strikePeakDb
      ),
      rate,
      0.1
    ),
});
