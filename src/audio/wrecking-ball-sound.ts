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
const TURNS = 2;

const BALL: Steel = { count: 26, hz: [95, 1500], tau: 0.2, slopeDb: 3 };
const PANEL: Steel = { count: 44, hz: [320, 7500], tau: 0.07, slopeDb: 1.5 };
const LINK: Steel = { count: 9, hz: [1300, 8500], tau: 0.022, slopeDb: 1 };

/** Two chain links that touch: a very short click and the ring of the links. */
const link = (sampleRate: number, size = 1): Samples => {
  const samples = strikeSteel(sampleRate, LINK, size);
  const click = bandClick(sampleRate, 0.0015, rand(3000, 6000), 0.8);
  mixInto(samples, normalize(click), sampleRate, 0, 0.5);
  return samples;
};

/** The chain jerks: some links touch almost at the same time. */
const jerk = (
  into: Samples,
  sampleRate: number,
  at: number,
  links: number,
  db: number
): void => {
  let t = at;
  for (let i = 0; i < links; i++) {
    const level = dbGain(db - i * 1.2 + rand(-5, 0));
    mixInto(into, link(sampleRate, rand(0.9, 1.7)), sampleRate, t, level);
    t += rand(0.008, 0.04);
  }
};

/** Noise in a band, with a level that changes a little, as moving air has. */
const air = (
  sampleRate: number,
  seconds: number,
  lowHz: number,
  highHz: number
): Samples => {
  const noise = whiteNoise(sampleRate, seconds);
  filter(noise, sampleRate, "lowpass", highHz);
  filter(noise, sampleRate, "lowpass", highHz * 1.5);
  filter(noise, sampleRate, "highpass", lowHz);
  return normalize(wander(noise, sampleRate, 14, 2.5));
};

/** The heavy ball pushes the air one time in each turn, and the chain jerks while it pulls the ball. */
const renderLoop = (sampleRate: number, seconds: number): Samples => {
  const samples = createSamples(sampleRate, seconds);
  const turn = seconds / TURNS;
  const body = air(sampleRate, seconds, 45, 230);
  const edge = air(sampleRate, seconds, 250, 900);
  for (let i = 0; i < samples.length; i++) {
    // The ball is loud from the start, and it passes the camera one time in each turn.
    const phase = i / sampleRate / turn + 0.3;
    const near = (1 - Math.cos(2 * Math.PI * phase)) / 2;
    samples[i] = body[i] * (0.3 + 0.7 * near) + edge[i] * 0.55 * near ** 3;
  }
  for (let i = 0; i < TURNS; i++) {
    jerk(samples, sampleRate, i * turn + rand(0.02, 0.08), 5, -11);
    jerk(samples, sampleRate, (i + rand(0.42, 0.6)) * turn, 3, -15);
  }
  poisson(
    0,
    seconds - 0.05,
    () => 7,
    0.03,
    (at) => jerk(samples, sampleRate, at, 1, -19)
  );
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= dbGain(RISE_DB * (i / samples.length - 1));
  }
  return samples;
};

/** The hit: the weight of the ball, the sheet metal that folds, the ring of the steel, and the pieces that fall. */
const renderHit = (sampleRate: number): Samples => {
  const seconds = 0.7;
  const samples = createSamples(sampleRate, seconds);
  const add = (part: Samples, at: number, db: number) =>
    mixInto(samples, part, sampleRate, at, dbGain(db));
  add(thump(sampleRate, 90, 40, 0.08, 0.001, 0.08), 0, -4);
  const blow = air(sampleRate, 0.25, 60, 420);
  add(envelope(blow, sampleRate, 0.001, 0.05), 0, -3);
  const crack = whiteNoise(sampleRate, 0.04);
  filter(crack, sampleRate, "highpass", 1800);
  add(normalize(envelope(crack, sampleRate, 0.0003, 0.006)), 0, -3);
  add(strikeSteel(sampleRate, BALL), 0, -4);
  add(strikeSteel(sampleRate, PANEL), 0.002, 1);
  // The metal folds in many small breaks. They come fast at first, and then slower.
  poisson(
    0.006,
    0.3,
    (t) => 240 * Math.exp(-t / 0.09),
    0.002,
    (at) => {
      const fold = bandClick(
        sampleRate,
        rand(0.002, 0.009),
        rand(500, 3800),
        rand(0.7, 1.6)
      );
      add(normalize(fold), at, -2 - at * 40 + rand(-7, 2));
    }
  );
  // Two panels move after the blow, and then small pieces fall on the ground.
  add(strikeSteel(sampleRate, PANEL, 1.3), rand(0.05, 0.08), -5);
  add(strikeSteel(sampleRate, PANEL, 0.9), rand(0.13, 0.18), -9);
  let at = 0.24;
  for (let i = 0; i < 7; i++) {
    add(link(sampleRate, rand(0.8, 2.4)), at, -11 - i * 1.5 + rand(-3, 2));
    at += rand(0.025, 0.09);
  }
  // The echo from the walls of the arena
  const echo = air(sampleRate, seconds - 0.03, 120, 1600);
  add(envelope(echo, sampleRate, 0.02, 0.14), 0.03, -15);
  return samples;
};

/** The warning: a lock opens, a diesel winch pulls, and the chain becomes tight. */
const renderWarning = (sampleRate: number): Samples => {
  const seconds = 0.4;
  const samples = createSamples(sampleRate, seconds);
  const add = (part: Samples, at: number, db: number) =>
    mixInto(samples, part, sampleRate, at, dbGain(db));
  add(strikeSteel(sampleRate, PANEL, 1.6), 0, -7);
  add(thump(sampleRate, 110, 65, 0.03, 0.001, 0.03), 0, -5);
  // Each stroke of the winch motor is a short burst of low noise, so it has no pure tone.
  let t = 0.02;
  while (t < seconds - 0.03) {
    const share = t / seconds;
    const stroke = air(sampleRate, 0.03, 60, 380 + 420 * share);
    add(envelope(stroke, sampleRate, 0.002, 0.009), t, -7 + rand(-2, 1));
    t += rand(0.95, 1.05) / (38 + 34 * share);
  }
  // The oil in the hydraulic hoses
  const oil = whiteNoise(sampleRate, seconds);
  sweepFilter(oil, sampleRate, "bandpass", 650, 1500, seconds, 3);
  add(envelope(normalize(oil), sampleRate, 0.12, 0.4), 0, -17);
  for (let i = 0; i < 4; i++) {
    add(link(sampleRate, 1.8 - i * 0.2), 0.06 + i * 0.075, -11 + i);
  }
  jerk(samples, sampleRate, 0.33, 3, -5);
  return samples;
};

/** Wrecking Ball: the strike plays at each hit of the ball, and the extra layer plays in the warning. */
export const wreckingBallRecipe = (
  tuning: Readonly<PowerSoundTuning>,
  seconds: number
): PowerRecipe => {
  const loud = (samples: Samples, rate: number, fade: number) =>
    fadeOut(
      normalize(drive(normalize(samples), 1.6), tuning.strikePeakDb),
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
      (rate) => loud(renderHit(rate), rate, 0.1)
    ),
    renderExtra: (rate) => loud(renderWarning(rate), rate, 0.03),
  };
};
