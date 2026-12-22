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
  type Samples,
  sweepFilter,
  thump,
  whiteNoise,
} from "./power-synth";

/** Noise in a band, with a peak of 0 dB. */
const band = (
  sampleRate: number,
  seconds: number,
  fromHz: number,
  toHz: number
): Samples => {
  const samples = whiteNoise(sampleRate, seconds);
  filter(samples, sampleRate, "highpass", fromHz, 0.7);
  filter(samples, sampleRate, "lowpass", toHz, 0.7);
  return normalize(samples);
};

/** The cough of a ready jet: a soft pop and a short breath of noise. */
const renderCough = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 0.25);
  const breath = band(sampleRate, 0.15, 300, 1200);
  mixInto(
    samples,
    thump(sampleRate, 160, 70, 0.04, 0.003, 0.03),
    sampleRate,
    0
  );
  mixInto(
    samples,
    envelope(breath, sampleRate, 0.01, 0.05),
    sampleRate,
    0.03,
    dbGain(-5)
  );
  return samples;
};

/** A stun or a freeze stopped the charge: the burner goes out. */
const renderStopped = (sampleRate: number): Samples => {
  const roar = drive(band(sampleRate, 0.35, 60, 1200), 3);
  sweepFilter(roar, sampleRate, "lowpass", 1400, 120, 0.3);
  return envelope(roar, sampleRate, 0.005, 0.12);
};

interface FullSendSoundTuning extends PowerSoundTuning {
  loopUrls: string[];
  strikeUrls: string[];
  loopDb: number;
  readyPeakDb: number;
  stoppedPeakDb: number;
}

/**
 * Full Send: the loop is the charge, and the strike is the launch. The launch has no crash.
 * AIDEV-NOTE: `scripts/render-full-send.sh` renders the charge and the launch from the nitro layers. The charge rises
 * for 0.3 s, so render it again after a change of `chargeSeconds`.
 */
export const fullSendRecipe = (
  tuning: Readonly<FullSendSoundTuning>
): PowerRecipe => {
  const finish = (samples: Samples, db: number, rate: number) =>
    fadeOut(normalize(samples, db), rate, 0.02);
  return {
    ...recipeOf(tuning),
    samples: {
      loop: tuning.loopUrls,
      strike: tuning.strikeUrls,
      loopDb: tuning.loopDb,
    },
    renderReady: (rate) => finish(renderCough(rate), tuning.readyPeakDb, rate),
    renderStopped: (rate) =>
      finish(renderStopped(rate), tuning.stoppedPeakDb, rate),
  };
};
