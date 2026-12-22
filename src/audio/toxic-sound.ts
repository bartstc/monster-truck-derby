import {
  recipeOf,
  type PowerRecipe,
  type PowerSoundTuning,
} from "./power-sound";
import {
  along,
  bubble,
  createSamples,
  dbGain,
  fadeOut,
  filter,
  mixInto,
  normalize,
  poisson,
  rand,
  type Samples,
  wander,
} from "./power-synth";

/** The acid sizzle: sparse clicks at `rate` per s with random levels, high-passed at 1.5 kHz. */
const sizzle = (sampleRate: number, seconds: number, rate: number): Samples => {
  const samples = createSamples(sampleRate, seconds);
  const chance = rate / sampleRate;
  for (let i = 0; i < samples.length; i++) {
    if (Math.random() < chance) samples[i] = rand(-1, 1) * dbGain(rand(-30, 0));
  }
  return normalize(filter(samples, sampleRate, "highpass", 1500));
};

/** Venom Strike: thick bubbles (9 → 12 per s, doubled in the last 1 s), a boil of small bubbles and a sizzle. */
const renderLoop = (sampleRate: number, seconds: number): Samples => {
  const samples = sizzle(sampleRate, seconds, 1200);
  wander(samples, sampleRate, 0.5, 3);
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= dbGain(-8) * Math.min(1, i / sampleRate / 0.1);
  }
  const last = (t: number): number => (t > seconds - 1 ? 2 : 1);
  poisson(
    0.03,
    seconds - 0.1,
    (t) => along([9, 12], t / seconds) * last(t),
    0.04,
    (t) => {
      const hz = rand(120, 500);
      const level = dbGain(along([-2, 0], t / seconds) + rand(-3, 3));
      mixInto(
        samples,
        bubble(sampleRate, hz, rand(0.06, 0.16)),
        sampleRate,
        t,
        level
      );
    }
  );
  poisson(
    0.03,
    seconds - 0.05,
    (t) => along([40, 80], t / seconds),
    0.005,
    (t) => {
      const level = dbGain(-12 + rand(-8, 8));
      mixInto(
        samples,
        bubble(sampleRate, rand(300, 1200), rand(0.02, 0.05)),
        sampleRate,
        t,
        level
      );
    }
  );
  return samples;
};

/** Venom Strike: the loop plays while the power is active. A punch plays only the normal crash. */
export const toxicRecipe = (
  tuning: Readonly<PowerSoundTuning>,
  seconds: number
): PowerRecipe =>
  recipeOf(tuning, (rate) =>
    fadeOut(normalize(renderLoop(rate, seconds), tuning.loopPeakDb), rate, 0.03)
  );
