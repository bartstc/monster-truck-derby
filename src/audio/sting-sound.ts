import {
  recipeOf,
  type PowerRecipe,
  type PowerSoundTuning,
} from "./power-sound";
import {
  bandClick,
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

const SECONDS = 0.35;
/** The center of the whip rises to its top, and then it falls. In Hz and s. */
const WHIP_HZ = [800, 4000, 1200] as const;
const RISE_SECONDS = 0.07;
const FALL_SECONDS = 0.2;

/** A band of noise whose center moves, with a level that follows it. */
const air = (
  sampleRate: number,
  seconds: number,
  fromHz: number,
  toHz: number
): Samples =>
  normalize(
    sweepFilter(
      whiteNoise(sampleRate, seconds),
      sampleRate,
      "bandpass",
      fromHz,
      toHz,
      seconds,
      1.4
    )
  );

/** The air whip: it swells up to the top, and then it dies away. */
const whip = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, SECONDS);
  const rise = air(sampleRate, RISE_SECONDS, WHIP_HZ[0], WHIP_HZ[1]);
  for (let i = 0; i < rise.length; i++) rise[i] *= (i / rise.length) ** 2;
  const fall = air(sampleRate, FALL_SECONDS, WHIP_HZ[1], WHIP_HZ[2]);
  mixInto(samples, rise, sampleRate, 0);
  mixInto(
    samples,
    envelope(fall, sampleRate, 0.002, 0.06),
    sampleRate,
    RISE_SECONDS
  );
  return samples;
};

/** The tires: a rough tone in the band 1.5-3 kHz, so that it is a chirp and not a whine. */
const tires = (sampleRate: number): Samples => {
  const seconds = 0.16;
  const tone = sweep(
    sampleRate,
    seconds,
    rand(2500, 2900),
    rand(1500, 1700),
    seconds,
    "triangle"
  );
  wander(tone, sampleRate, 90, 5);
  const rub = filter(
    whiteNoise(sampleRate, seconds),
    sampleRate,
    "bandpass",
    2100,
    1.5
  );
  mixInto(tone, normalize(rub), sampleRate, 0, 0.8);
  return envelope(normalize(tone), sampleRate, 0.008, 0.045);
};

/** The low layer: the body of the truck moves, so the sound is thick and not only air. */
const renderStrike = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, SECONDS);
  const low = createSamples(sampleRate, SECONDS);
  mixInto(low, thump(sampleRate, 150, 55, 0.08, 0.004, 0.06), sampleRate, 0);
  mixInto(
    low,
    normalize(bandClick(sampleRate, 0.01, rand(300, 400), 0.8)),
    sampleRate,
    0,
    dbGain(-6)
  );
  mixInto(samples, drive(normalize(low), 3), sampleRate, 0);
  mixInto(samples, whip(sampleRate), sampleRate, 0, dbGain(-1));
  mixInto(samples, tires(sampleRate), sampleRate, 0.02, dbGain(-9));
  return samples;
};

/** Sting: one short sound at the press, and no loop. */
export const stingRecipe = (tuning: Readonly<PowerSoundTuning>): PowerRecipe =>
  recipeOf(tuning, undefined, (rate) =>
    fadeOut(
      normalize(drive(normalize(renderStrike(rate)), 1.5), tuning.strikePeakDb),
      rate,
      0.04
    )
  );
