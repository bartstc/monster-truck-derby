import {
  type PowerRecipe,
  type PowerSoundTuning,
  recipeOf,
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
  sweepFilter,
  thump,
  wander,
  whiteNoise,
} from "./power-synth";

/** The loop becomes louder by this much. */
const RISE_DB = 3;
/** The firing rate of the engine at the start and at the end of the loop. In Hz. */
const FIRE_HZ = [62, 88] as const;

/** A deep V8 with uneven firing: a saw at the firing rate, a second one at half of it, and drive. */
const roar = (sampleRate: number, seconds: number): Samples => {
  const [from, to] = FIRE_HZ;
  const samples = sweep(sampleRate, seconds, from, to, seconds, "saw");
  // The half rate and a rate next to it give the lope of a V8.
  for (const [share, db] of [
    [0.5, -3],
    [0.253, -8],
    [1.51, -8],
  ] as const) {
    const tone = sweep(
      sampleRate,
      seconds,
      from * share,
      to * share,
      seconds,
      "saw"
    );
    mixInto(samples, tone, sampleRate, 0, dbGain(db));
  }
  const dirty = drive(normalize(samples), 4);
  const low = filter(dirty, sampleRate, "lowpass", 900);
  return normalize(filter(low, sampleRate, "highpass", 60));
};

/** The roar with the whine of the blower. The whine stays under the roar. */
const renderLoop = (sampleRate: number, seconds: number): Samples => {
  const samples = roar(sampleRate, seconds);
  const whine = sweep(sampleRate, seconds, 700, 1500, seconds, "triangle");
  mixInto(samples, whine, sampleRate, 0, dbGain(-17));
  wander(samples, sampleRate, 12, 2);
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= dbGain(RISE_DB * (i / samples.length - 1));
  }
  return samples;
};

/** The start: a hard bark, a thump, and the screech of the tires. */
const renderStrike = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 0.8);
  const bark = envelope(roar(sampleRate, 0.5), sampleRate, 0.004, 0.14);
  mixInto(samples, bark, sampleRate, 0);
  mixInto(samples, thump(sampleRate, 100, 45, 0.1, 0.002, 0.16), sampleRate, 0);
  const screech = sweepFilter(
    whiteNoise(sampleRate, 0.7),
    sampleRate,
    "bandpass",
    1900,
    1200,
    0.7,
    9
  );
  mixInto(
    samples,
    envelope(normalize(screech), sampleRate, 0.03, 0.22),
    sampleRate,
    0.05,
    dbGain(-9)
  );
  return samples;
};

/** The end: one backfire. */
const renderExtra = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 0.3);
  mixInto(
    samples,
    thump(sampleRate, rand(130, 160), 50, 0.04, 0.001, 0.06),
    sampleRate,
    0
  );
  const crack = filter(
    whiteNoise(sampleRate, 0.2),
    sampleRate,
    "lowpass",
    1800
  );
  mixInto(
    samples,
    envelope(normalize(crack), sampleRate, 0.001, 0.03),
    sampleRate,
    0,
    dbGain(-3)
  );
  return samples;
};

/** Plow: the strike plays at the start of the active time, and the extra layer plays at its end. */
export const plowRecipe = (
  tuning: Readonly<PowerSoundTuning>,
  seconds: number
): PowerRecipe => {
  const loud = (samples: Samples, rate: number, fade: number) =>
    fadeOut(
      normalize(drive(normalize(samples), 3), tuning.strikePeakDb),
      rate,
      fade
    );
  return {
    ...recipeOf(
      tuning,
      (rate) =>
        fadeOut(
          normalize(renderLoop(rate, seconds), tuning.loopPeakDb),
          rate,
          0.03
        ),
      (rate) => loud(renderStrike(rate), rate, 0.1)
    ),
    renderExtra: (rate) => loud(renderExtra(rate), rate, 0.03),
  };
};
