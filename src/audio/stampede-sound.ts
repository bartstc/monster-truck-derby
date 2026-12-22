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
  sweepFilter,
  thump,
  wander,
  whiteNoise,
} from "./power-synth";

/** One hoof stomp: a low thump at 60 → 40 Hz, a dirt burst and a small click, with drive. */
const stomp = (sampleRate: number): Samples => {
  const samples = thump(sampleRate, rand(55, 70), 40, 0.04, 0.002, 0.05);
  const dirt = filter(whiteNoise(sampleRate, 0.1), sampleRate, "lowpass", 800);
  mixInto(
    samples,
    envelope(normalize(dirt), sampleRate, 0.001, 0.03),
    sampleRate,
    0,
    0.5
  );
  mixInto(
    samples,
    normalize(bandClick(sampleRate, 0.002, rand(2000, 4000), 1)),
    sampleRate,
    0,
    0.2
  );
  return drive(normalize(samples), 3);
};

/** A snort: noise through a bandpass that falls from 900 to 400 Hz in 150–250 ms. */
const snort = (sampleRate: number): Samples => {
  const seconds = rand(0.15, 0.25);
  const samples = sweepFilter(
    whiteNoise(sampleRate, seconds),
    sampleRate,
    "bandpass",
    900,
    400,
    seconds,
    2
  );
  return normalize(envelope(samples, sampleRate, 0.01, seconds * 0.4));
};

/** Stampede: a low rumble bed and a gallop of stomp pairs (3 → 7 per s, 1.5 times in the last 1 s), with snorts. */
const renderLoop = (sampleRate: number, seconds: number): Samples => {
  const samples = filter(
    whiteNoise(sampleRate, seconds),
    sampleRate,
    "lowpass",
    150
  );
  wander(normalize(samples), sampleRate, 4, 4);
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= dbGain(-10) * Math.min(1, i / sampleRate / 0.1);
  }
  for (let t = 0.03; t < seconds - 0.3;) {
    const share = t / seconds;
    const rate = along([3, 7], share) * (t > seconds - 1 ? 1.5 : 1);
    const level = dbGain(along([-2, 0], share));
    mixInto(
      samples,
      stomp(sampleRate),
      sampleRate,
      t,
      level * dbGain(rand(-2, 0))
    );
    mixInto(
      samples,
      stomp(sampleRate),
      sampleRate,
      t + rand(0.07, 0.11),
      level * dbGain(rand(-5, -2))
    );
    t += (1 + rand(-0.1, 0.1)) / rate;
  }
  for (let t = rand(0.5, 1.2); t < seconds - 0.4; t += rand(1, 2)) {
    mixInto(samples, snort(sampleRate), sampleRate, t, dbGain(-6));
  }
  return samples;
};

/** The hit: a deep boom at 55 → 30 Hz 25 ms after the crash, a rumble, and dirt debris that falls back. */
const renderStrike = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 1.4);
  mixInto(
    samples,
    drive(thump(sampleRate, 55, 30, 0.3, 0.003, 0.3), 5),
    sampleRate,
    0.025
  );
  const rumble = filter(
    whiteNoise(sampleRate, 1.3),
    sampleRate,
    "lowpass",
    200
  );
  mixInto(
    samples,
    envelope(normalize(rumble), sampleRate, 0.01, 0.4),
    sampleRate,
    0.02,
    dbGain(-3)
  );
  poisson(
    0.05,
    1.2,
    (t) => along([30, 3], t / 1.2),
    0.01,
    (t) => {
      const grain = bandClick(
        sampleRate,
        rand(0.002, 0.01),
        rand(300, 3000),
        rand(1, 3)
      );
      mixInto(
        samples,
        normalize(grain),
        sampleRate,
        t,
        dbGain(along([-4, -14], t / 1.2) + rand(-3, 3))
      );
    }
  );
  return samples;
};

/** Stampede: the loop plays while the hit is loaded. The strike layer plays on the crash of the stampede hit. */
export const stampedeRecipe = (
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
    // The drive makes the strike louder at the same peak, so it stays heavy over the crash.
    (rate) =>
      fadeOut(
        normalize(drive(normalize(renderStrike(rate)), 3), tuning.strikePeakDb),
        rate,
        0.1
      )
  );
