import {
  recipeOf,
  type PowerRecipe,
  type PowerSoundTuning,
} from "./power-sound";
import {
  along,
  createSamples,
  dbGain,
  drive,
  envelope,
  fadeOut,
  mixInto,
  normalize,
  rand,
  type Samples,
  sweep,
  sweepFilter,
  thump,
  whiteNoise,
} from "./power-synth";

/** The fixed pitch steps of the data chatter, in Hz. Stepped pitches sound digital. */
const STEPS = [1200, 1600, 2000, 2400, 3200, 4000];

const step = (): number => STEPS[Math.floor(Math.random() * STEPS.length)];

/** Holds each 4th sample and keeps 6 bits: the bit-crush of the chatter. In place. */
const crush = (samples: Samples): Samples => {
  for (let i = 0; i < samples.length; i++) {
    const held = samples[i - (i % 4)];
    samples[i] = Math.round(held * 32) / 32;
  }
  return samples;
};

/** The charge: square blips on a grid that speeds up (30 → 10 ms), over a rising sine with its 3rd harmonic. */
const renderCharge = (sampleRate: number, seconds: number): Samples => {
  const samples = createSamples(sampleRate, seconds);
  for (let t = 0; t < seconds - 0.02; t += along([0.03, 0.01], t / seconds)) {
    const hz = step();
    const blip = sweep(sampleRate, rand(0.008, 0.015), hz, hz, 1, "square");
    mixInto(samples, blip, sampleRate, t, dbGain(along([-6, 0], t / seconds)));
  }
  crush(samples);
  const rise = sweep(sampleRate, seconds, 200, 2500, seconds);
  const third = sweep(sampleRate, seconds, 600, 7500, seconds);
  for (let i = 0; i < rise.length; i++) {
    const share = i / rise.length;
    samples[i] += (rise[i] + third[i] * 0.3) * dbGain(along([-8, 0], share));
  }
  return samples;
};

/** The pulse: a clean thump at 80 → 38 Hz, an outward noise sweep 6 → 0.6 kHz, then the power-down blips. */
const renderPulse = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 1.4);
  mixInto(
    samples,
    drive(thump(sampleRate, 80, 38, 0.12, 0.002, 0.09), 1.5),
    sampleRate,
    0
  );
  const click = envelope(whiteNoise(sampleRate, 0.003), sampleRate, 0, 0.001);
  mixInto(samples, click, sampleRate, 0, 0.6);
  const tear = whiteNoise(sampleRate, 0.4);
  sweepFilter(tear, sampleRate, "bandpass", 6000, 600, 0.35, 2);
  envelope(tear, sampleRate, 0.01, 0.15);
  mixInto(samples, normalize(tear), sampleRate, 0.01, dbGain(-4));
  let hz = 3000;
  for (let t = 0.4; t < 1.3 && hz > 700; t += rand(0.12, 0.16)) {
    const blip = envelope(
      sweep(sampleRate, 0.03, hz, hz, 1),
      sampleRate,
      0.002,
      0.012
    );
    mixInto(samples, blip, sampleRate, t, dbGain(-8));
    hz *= 0.8;
  }
  return samples;
};

/** EMP Pulse: the charge plays while the EMP charges. The pulse plays at the release, without a crash. */
export const empRecipe = (
  tuning: Readonly<PowerSoundTuning>,
  seconds: number
): PowerRecipe =>
  recipeOf(
    tuning,
    (rate) =>
      fadeOut(
        normalize(renderCharge(rate, seconds), tuning.loopPeakDb),
        rate,
        0.01
      ),
    (rate) =>
      fadeOut(normalize(renderPulse(rate), tuning.strikePeakDb), rate, 0.05)
  );
