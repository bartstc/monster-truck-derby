import bunkerData from "@/data/trucks/bunker.json";

import {
  recipeOf,
  type PowerRecipe,
  type PowerSoundTuning,
} from "./power-sound";
import {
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
  thump,
  wander,
  whiteNoise,
} from "./power-synth";

/** The partials of thick steel. They are not whole multiples, so it sounds like a plate and not like a note. */
const PARTIALS = [1, 1.51, 2.02, 2.74, 3.76] as const;
const { telegraphSeconds } = bunkerData.brace;

/** Steel that rings at `hz`. High partials are weaker and shorter. */
const steel = (sampleRate: number, hz: number, tau: number): Samples => {
  const samples = createSamples(sampleRate, tau * 5);
  PARTIALS.forEach((ratio, i) => {
    const tone = thump(
      sampleRate,
      hz * ratio * rand(0.99, 1.01),
      hz * ratio * 0.98,
      0.1,
      0.001,
      tau / (1 + i * 0.6)
    );
    mixInto(samples, tone, sampleRate, 0, dbGain(-3 * i));
  });
  return normalize(samples);
};

/** A dull knock of noise below `hz`. */
const knock = (sampleRate: number, hz: number, tau: number): Samples => {
  const noise = filter(
    whiteNoise(sampleRate, tau * 5),
    sampleRate,
    "lowpass",
    hz
  );
  return envelope(normalize(noise), sampleRate, 0.001, tau);
};

/** One plate that locks: a short steel hit, a knock and a low thump. */
const clank = (sampleRate: number, hz: number): Samples => {
  const samples = createSamples(sampleRate, 0.5);
  mixInto(samples, steel(sampleRate, hz, 0.09), sampleRate, 0, dbGain(-3));
  mixInto(samples, knock(sampleRate, 1400, 0.02), sampleRate, 0, dbGain(-2));
  mixInto(samples, thump(sampleRate, 95, 45, 0.05, 0.002, 0.08), sampleRate, 0);
  return drive(normalize(samples), 3);
};

/** Brace: the plates slide in the telegraph, lock with two clanks, and then hum until the end. They open with a clank. */
const renderLoop = (sampleRate: number, seconds: number): Samples => {
  const samples = createSamples(sampleRate, seconds);
  const slide = filter(
    whiteNoise(sampleRate, telegraphSeconds),
    sampleRate,
    "bandpass",
    320,
    1.5
  );
  mixInto(
    samples,
    drive(normalize(wander(normalize(slide), sampleRate, 30, 6)), 2),
    sampleRate,
    0,
    dbGain(-10)
  );
  const lock = telegraphSeconds - 0.03;
  mixInto(samples, clank(sampleRate, 175), sampleRate, lock - 0.09, dbGain(-5));
  mixInto(samples, clank(sampleRate, 130), sampleRate, lock);

  const humSeconds = seconds - lock;
  const hum = createSamples(sampleRate, humSeconds);
  // Two tones that are close together beat slowly.
  for (const [hz, db] of [
    [55, 0],
    [55.7, -2],
    [110.6, -6],
    [165, -12],
  ] as const) {
    const tone = sweep(sampleRate, humSeconds, hz, hz, humSeconds, "triangle");
    mixInto(hum, tone, sampleRate, 0, dbGain(db));
  }
  const body = drive(normalize(hum), 2);
  for (let i = 0; i < body.length; i++) {
    body[i] *= Math.min(1, i / sampleRate / 0.2);
  }
  mixInto(samples, body, sampleRate, lock, dbGain(-10));
  mixInto(
    samples,
    clank(sampleRate, 150),
    sampleRate,
    seconds - 0.25,
    dbGain(-9)
  );
  return samples;
};

/** The blocked hit: a deep bell of thick steel, a knock and a low thump. */
const renderStrike = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 1.5);
  mixInto(samples, steel(sampleRate, rand(98, 110), 0.32), sampleRate, 0);
  mixInto(samples, knock(sampleRate, 1100, 0.03), sampleRate, 0, dbGain(-2));
  mixInto(samples, thump(sampleRate, 80, 38, 0.08, 0.002, 0.16), sampleRate, 0);
  return samples;
};

/** Brace: the loop starts with the telegraph. The strike plays at each blocked hit, and the loop continues. */
export const braceRecipe = (
  tuning: Readonly<PowerSoundTuning>,
  seconds: number
): PowerRecipe =>
  recipeOf(
    tuning,
    (rate) =>
      fadeOut(
        normalize(renderLoop(rate, seconds), tuning.loopPeakDb),
        rate,
        0.03
      ),
    (rate) =>
      fadeOut(
        normalize(
          drive(normalize(renderStrike(rate)), 2.5),
          tuning.strikePeakDb
        ),
        rate,
        0.1
      )
  );
