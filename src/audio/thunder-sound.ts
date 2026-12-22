import type thunderData from "@/data/thunder-sound.json";

import { type PowerRecipe } from "./power-sound";
import {
  along,
  chirp,
  comb,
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
  randomIn,
  type Samples,
  sparkTrain,
  sweep,
  wander,
  whiteNoise,
} from "./power-synth";

export type ThunderTuning = typeof thunderData;

const randomCount = (pair: readonly number[]): number =>
  Math.round(randomIn(pair));

/** 1 to 3 chirp impulses inside 6 ms, with drive: one snap of an arc. */
const snap = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 0.012);
  const count = randomCount([1, 3]);
  for (let n = 0; n < count; n++) {
    mixInto(
      samples,
      chirp(sampleRate),
      sampleRate,
      rand(0, 0.006),
      dbGain(rand(-4, 0))
    );
  }
  return drive(normalize(samples), 3);
};

// ---- Loop --------------------------------------------------------------------------------------------------------

/** The beating hum: 2 saws 0.4 Hz apart, clipped at ±0.5, a comb filter and a slow random level (Farnell). */
const hum = (sampleRate: number, seconds: number, hz: number): Samples => {
  const samples = sweep(sampleRate, seconds, hz - 0.2, hz - 0.2, 1, "saw");
  const other = sweep(sampleRate, seconds, hz + 0.2, hz + 0.2, 1, "saw");
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.max(-0.5, Math.min(0.5, (samples[i] + other[i]) / 2));
  }
  comb(samples, sampleRate, 0.01, 0.2);
  return normalize(wander(samples, sampleRate, 2, 3));
};

/**
 * The loaded punch: hum, spark-gap buzz, snaps and sputters. It builds by the break rate and the snap rate, and the
 * snap rate doubles in the last 1 s.
 */
export const renderLoop = (
  sampleRate: number,
  tuning: ThunderTuning
): Samples => {
  const { loop } = tuning;
  const { seconds } = loop;
  const samples = hum(sampleRate, seconds, loop.humHz);
  const lastDb = (t: number): number =>
    t > seconds - 1 ? loop.lastSecondDb : 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    samples[i] *=
      dbGain(along(loop.humDb, t / seconds)) * Math.min(1, t / 0.15);
  }
  sparkTrain(samples, sampleRate, 0, seconds, {
    bps: (t) => along(loop.bps, t / seconds),
    level: (t) => dbGain(along(loop.gapDb, t / seconds) + lastDb(t)),
    jitter: loop.jitter,
    dropout: loop.dropout,
    minHz: 1500,
    maxHz: 5000,
  });
  const rate = (t: number): number =>
    along(loop.snapRate, t / seconds) * (t > seconds - 1 ? 2 : 1);
  poisson(0.05, seconds, rate, 0.03, (t) => {
    const level = dbGain(
      along(loop.snapDb, t / seconds) + lastDb(t) + rand(-3, 3)
    );
    mixInto(samples, snap(sampleRate), sampleRate, t, level);
  });
  // The sputter: all layers drop for 30–80 ms.
  const ramp = Math.round(0.005 * sampleRate);
  let t = randomIn(loop.sputterSeconds);
  while (t < seconds - 0.1) {
    const from = Math.round(t * sampleRate);
    const to = Math.round((t + rand(0.03, 0.08)) * sampleRate);
    const depth = dbGain(randomIn(loop.sputterDb));
    for (let i = from - ramp; i < to + ramp && i < samples.length; i++) {
      const edge = Math.min(
        1,
        (i - from + ramp) / ramp,
        (to + ramp - i) / ramp
      );
      samples[i] *= 1 - (1 - depth) * Math.max(0, edge);
    }
    t += randomIn(loop.sputterSeconds);
  }
  // The snaps stack with the boost of the last second, so the peak of the loop can pass the crash.
  let peak = 0;
  for (const value of samples) peak = Math.max(peak, Math.abs(value));
  if (peak > dbGain(loop.peakDb)) normalize(samples, loop.peakDb);
  return fadeOut(samples, sampleRate, 0.03);
};

// ---- Bolts -------------------------------------------------------------------------------------------------------

/**
 * One bolt: an electric zap of 60–160 ms. Noise in the band `zapHz` with a deep buzz at 90–140 Hz, dense chirp
 * crackle on top, then drive.
 */
// AIDEV-NOTE: The bolts must last some 100 ms each. Short chirps alone are hidden under the huge crash.
const bolt = (sampleRate: number, zapHz: readonly number[]): Samples => {
  const seconds = rand(0.06, 0.16);
  const samples = filter(
    whiteNoise(sampleRate, seconds),
    sampleRate,
    "bandpass",
    randomIn(zapHz),
    1.5
  );
  const buzzHz = rand(90, 140);
  for (let i = 0; i < samples.length; i++) {
    const buzz = Math.sin((2 * Math.PI * buzzHz * i) / sampleRate);
    samples[i] *= buzz > 0 ? 1 : 0.2;
  }
  normalize(samples, -4);
  for (let t = rand(0, 0.004); t < seconds - 0.01; t += rand(0.002, 0.008)) {
    const impulse = filter(
      chirp(sampleRate),
      sampleRate,
      "highpass",
      zapHz[0] / 2
    );
    mixInto(samples, normalize(impulse), sampleRate, t, dbGain(rand(-8, 0)));
  }
  envelope(samples, sampleRate, 0.002, seconds * 0.4);
  return drive(normalize(samples), 3);
};

/**
 * The bolts after a strike: zaps at a rate that falls from `rate[0]` to `rate[1]` per second, over a crackle bed.
 * The time 0 is the crash.
 */
export const renderBolts = (
  sampleRate: number,
  tuning: ThunderTuning
): Samples => {
  const { seconds, fromSeconds, rate, db, bedDb, bedBps, zapHz, peakDb } =
    tuning.bolts;
  const samples = createSamples(sampleRate, seconds + 0.2);
  const share = (t: number): number =>
    (t - fromSeconds) / (seconds - fromSeconds);
  sparkTrain(samples, sampleRate, fromSeconds, seconds, {
    bps: (t) => along(bedBps, share(t)),
    level: (t) => dbGain(along(bedDb, share(t))),
    jitter: 0.35,
    dropout: 0.08,
    minHz: zapHz[0] * 0.75,
    maxHz: zapHz[1],
  });
  poisson(
    fromSeconds,
    seconds,
    (t) => along(rate, share(t)),
    0.03,
    (t) => {
      const level = dbGain(along(db, share(t)) + rand(-3, 3));
      mixInto(samples, bolt(sampleRate, zapHz), sampleRate, t, level);
    }
  );
  return normalize(fadeOut(samples, sampleRate, 0.15), peakDb);
};

// ---- Recipe ------------------------------------------------------------------------------------------------------

export const thunderRecipe = (tuning: ThunderTuning): PowerRecipe => ({
  volume: tuning.volume,
  takes: { loop: tuning.takes.loop, strike: tuning.takes.bolts },
  fadeSeconds: tuning.loop.fadeSeconds,
  hearingMeters: tuning.bolts.hearingMeters,
  farLoudness: tuning.bolts.farLoudness,
  strikeDb: 0,
  renderLoop: (sampleRate) => renderLoop(sampleRate, tuning),
  renderStrike: (sampleRate) => renderBolts(sampleRate, tuning),
});
