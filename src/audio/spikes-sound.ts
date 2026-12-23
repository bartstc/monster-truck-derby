import {
  type PowerRecipe,
  type PowerSoundTuning,
  recipeOf,
} from "./power-sound";
import {
  bandClick,
  comb,
  createSamples,
  dbGain,
  drive,
  envelope,
  fadeOut,
  filter,
  mixInto,
  normalize,
  rand,
  type Samples,
  sweep,
  sweepFilter,
  thump,
  whiteNoise,
} from "./power-synth";

const SECONDS = 1.2;
/** The steel: the partials of a thick plate. They are not in tune, so it is a hit and not a bell. */
const STEEL_HZ = [210, 345, 560, 890, 1370, 2050];

const steel = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, SECONDS);
  const pitch = rand(0.94, 1.06);
  STEEL_HZ.forEach((hz, i) => {
    const tone = sweep(sampleRate, 0.4, hz * pitch * 1.04, hz * pitch, 0.05);
    // The high partials end first, so the end is low and thick.
    envelope(tone, sampleRate, 0.001, 0.11 / (1 + i * 0.5));
    mixInto(samples, tone, sampleRate, 0, dbGain(-2 * i));
  });
  return normalize(samples);
};

/** The air and the sand of the push: a low noise that opens fast and then closes. */
const blast = (sampleRate: number): Samples =>
  envelope(
    normalize(
      sweepFilter(
        whiteNoise(sampleRate, 0.9),
        sampleRate,
        "lowpass",
        2200,
        140,
        0.6
      )
    ),
    sampleRate,
    0.004,
    0.2
  );

/** The spikes come out and push: one heavy steel hit with a deep thump and a long low boom, and no loop after it. */
const renderStrike = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, SECONDS);
  mixInto(
    samples,
    thump(sampleRate, 130, 42, 0.09, 0.002, 0.14),
    sampleRate,
    0
  );
  // The boom of the push: it starts after the hit, and it is what makes the push large.
  mixInto(
    samples,
    thump(sampleRate, 85, 30, 0.25, 0.01, 0.22),
    sampleRate,
    0.02
  );
  mixInto(samples, steel(sampleRate), sampleRate, 0, dbGain(-4));
  mixInto(samples, blast(sampleRate), sampleRate, 0.01, dbGain(-3));
  const crack = normalize(bandClick(sampleRate, 0.012, rand(1600, 2200), 0.9));
  mixInto(samples, crack, sampleRate, 0, dbGain(-5));
  return samples;
};

/** A hit on the spikes: a dry crunch over the crash. */
const renderExtra = (sampleRate: number): Samples => {
  const noise = filter(
    filter(whiteNoise(sampleRate, 0.3), sampleRate, "highpass", 500),
    sampleRate,
    "lowpass",
    3000
  );
  const samples = comb(noise, sampleRate, 1 / rand(260, 340), 0.7);
  // Hard steps in the level make cracks in place of a smooth noise.
  const step = Math.round(sampleRate * 0.014);
  let level = 1;
  for (let i = 0; i < samples.length; i++) {
    if (i % step === 0) level = rand(0.15, 1);
    samples[i] *= level;
  }
  return envelope(normalize(samples), sampleRate, 0.001, 0.1);
};

/** Hidden Spikes: the strike plays when the spikes come out, and the extra layer plays at each hit on them. */
export const spikesRecipe = (
  tuning: Readonly<PowerSoundTuning>
): PowerRecipe => {
  const loud = (samples: Samples, rate: number, k: number, fade: number) =>
    fadeOut(
      normalize(drive(normalize(samples), k), tuning.strikePeakDb),
      rate,
      fade
    );
  return {
    ...recipeOf(tuning, undefined, (rate) =>
      loud(renderStrike(rate), rate, 2.5, 0.1)
    ),
    renderExtra: (rate) => loud(renderExtra(rate), rate, 3, 0.03),
  };
};
