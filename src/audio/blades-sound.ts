import {
  type PowerRecipe,
  type PowerSoundTuning,
  recipeOf,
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
  poisson,
  rand,
  type Samples,
  sweepFilter,
  thump,
  wander,
  whiteNoise,
} from "./power-synth";
import { type Steel, strikeSteel } from "./steel";

/** The loop becomes louder by this much. */
const RISE_DB = 3;

/** The long thin blade, its hinge, and the sheet metal of a target. */
const BLADE: Steel = { count: 16, hz: [2100, 7200], tau: 0.2, slopeDb: 2 };
const HINGE: Steel = { count: 16, hz: [480, 3200], tau: 0.05, slopeDb: 3 };
const SHEET: Steel = { count: 36, hz: [420, 8000], tau: 0.05, slopeDb: 1.5 };

/** Steel slides on steel: many small scratches in a band that moves from `from` to `to` Hz. */
const scrape = (
  sampleRate: number,
  seconds: number,
  from: number,
  to: number,
  q: number
): Samples => {
  const noise = wander(whiteNoise(sampleRate, seconds), sampleRate, 90, 5);
  return normalize(
    sweepFilter(noise, sampleRate, "bandpass", from, to, seconds, q)
  );
};

/** The blades come out: the slide on the hooks, the clear ring of both blades, and the lock of the hinges. */
const renderOut = (sampleRate: number): Samples => {
  const seconds = 0.45;
  const samples = createSamples(sampleRate, seconds);
  const add = (part: Samples, at: number, db: number) =>
    mixInto(samples, part, sampleRate, at, dbGain(db));
  const slide = scrape(sampleRate, 0.2, 2400, 6200, 2.2);
  add(envelope(slide, sampleRate, 0.05, 0.05), 0, -3);
  // The slide excites the blade many times, so the ring grows and has no hard start.
  for (let i = 0; i < 6; i++) {
    add(
      strikeSteel(sampleRate, BLADE, rand(0.97, 1.03)),
      i * 0.016,
      -14 + i * 2
    );
  }
  add(strikeSteel(sampleRate, HINGE), 0.1, -3);
  add(thump(sampleRate, 170, 90, 0.03, 0.001, 0.03), 0.1, -5);
  add(strikeSteel(sampleRate, BLADE, 1.12), 0.102, -5);
  return samples;
};

/** The thin steel hums in the wind. Each tone is noise in a very narrow band, so it moves as real steel does. */
const renderLoop = (sampleRate: number, seconds: number): Samples => {
  const samples = createSamples(sampleRate, seconds);
  for (const hz of [930, 1270, 1610, 2170]) {
    const tone = whiteNoise(sampleRate, seconds);
    filter(tone, sampleRate, "bandpass", hz * rand(0.97, 1.03), 45);
    const level = dbGain(-6 - (hz - 900) / 260);
    mixInto(samples, normalize(tone), sampleRate, 0, level);
  }
  wander(samples, sampleRate, 3, 3);
  const wind = whiteNoise(sampleRate, seconds);
  filter(wind, sampleRate, "highpass", 2000);
  filter(wind, sampleRate, "lowpass", 5000);
  mixInto(
    samples,
    normalize(wander(wind, sampleRate, 7, 3)),
    sampleRate,
    0,
    0.4
  );
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= dbGain(RISE_DB * (i / samples.length - 1));
  }
  return samples;
};

/** The cut: a hard bite, sheet metal that tears in fast small breaks from high to low, and the ring of the blade. */
const renderCut = (sampleRate: number): Samples => {
  const seconds = 0.38;
  const samples = createSamples(sampleRate, seconds);
  const add = (part: Samples, at: number, db: number) =>
    mixInto(samples, part, sampleRate, at, dbGain(db));
  add(thump(sampleRate, 130, 80, 0.04, 0.001, 0.05), 0, -5);
  add(strikeSteel(sampleRate, SHEET), 0, -2);
  const tear = scrape(sampleRate, 0.26, 5000, 1000, 1.4);
  add(envelope(tear, sampleRate, 0.004, 0.11), 0.002, 3);
  poisson(
    0.004,
    0.24,
    (t) => 420 * Math.exp(-t / 0.12),
    0.0015,
    (at) => {
      const hz = 5000 * 0.2 ** (at / 0.24) * rand(0.7, 1.4);
      const part = bandClick(sampleRate, rand(0.001, 0.005), hz, 1.2);
      add(normalize(part), at, 2 - at * 30 + rand(-7, 2));
    }
  );
  add(strikeSteel(sampleRate, BLADE, rand(0.9, 1.1)), 0.012, -10);
  add(strikeSteel(sampleRate, SHEET, 0.8), rand(0.12, 0.18), -11);
  return samples;
};

/** The blades go in: a short slide in the other direction, and the click of the hooks. */
const renderIn = (sampleRate: number): Samples => {
  const seconds = 0.25;
  const samples = createSamples(sampleRate, seconds);
  const add = (part: Samples, at: number, db: number) =>
    mixInto(samples, part, sampleRate, at, dbGain(db));
  const slide = scrape(sampleRate, 0.14, 5200, 2200, 2);
  add(envelope(slide, sampleRate, 0.03, 0.05), 0, -6);
  add(strikeSteel(sampleRate, HINGE, 0.8), 0.13, -2);
  add(strikeSteel(sampleRate, HINGE, 0.7), 0.155, -8);
  return samples;
};

/** Blades: the strike plays when the blades come out, the extra layer at each cut, and the end layer when they go in. */
export const bladesRecipe = (
  tuning: Readonly<PowerSoundTuning>,
  seconds: number
): PowerRecipe => {
  const loud = (samples: Samples, rate: number, fade: number, db = 0) =>
    fadeOut(
      normalize(drive(normalize(samples), 1.5), tuning.strikePeakDb + db),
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
      (rate) => loud(renderOut(rate), rate, 0.12, -3)
    ),
    renderExtra: (rate) => loud(renderCut(rate), rate, 0.08),
    renderEnd: (rate) => loud(renderIn(rate), rate, 0.05, -8),
  };
};
