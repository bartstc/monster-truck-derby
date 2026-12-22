import {
  recipeOf,
  type PowerRecipe,
  type PowerSoundTuning,
} from "./power-sound";
import {
  along,
  bandClick,
  bubble,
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

/** One heart sound: a low sine with low noise, driven so that it cuts through the engine, and a small tick. */
const beat = (sampleRate: number, hz: number): Samples => {
  const samples = thump(sampleRate, hz, hz, 1, 0.005, 0.06);
  const body = filter(whiteNoise(sampleRate, 0.1), sampleRate, "lowpass", 400);
  mixInto(samples, envelope(body, sampleRate, 0.005, 0.03), sampleRate, 0, 0.5);
  drive(normalize(samples), 4);
  mixInto(
    samples,
    normalize(bandClick(sampleRate, 0.002, 1500, 2)),
    sampleRate,
    0,
    dbGain(-10)
  );
  return samples;
};

/** The growl: a pulse train at 55–70 Hz with jitter and a 25 Hz roughness, through 3 formants, then drive. */
const growl = (sampleRate: number, seconds: number): Samples => {
  const pulses = createSamples(sampleRate, seconds);
  const hz = rand(55, 70);
  for (let t = 0; t < seconds; t += (1 + rand(-0.08, 0.08)) / hz) {
    pulses[Math.round(t * sampleRate)] = 1;
  }
  const samples = createSamples(sampleRate, seconds);
  for (const formant of [300, 850, 2000]) {
    const band = filter(pulses.slice(), sampleRate, "bandpass", formant, 5);
    mixInto(samples, normalize(band), sampleRate, 0, formant === 300 ? 1 : 0.5);
  }
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= 0.7 + 0.3 * Math.sin((2 * Math.PI * 25 * i) / sampleRate);
  }
  return drive(normalize(samples), 4);
};

/** The flaps of a bat: 3–6 noise bursts of 40–70 ms at 700 Hz, 6–10 flaps per s. */
const wings = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 1);
  const count = Math.round(rand(3, 6));
  const gap = 1 / rand(6, 10);
  for (let n = 0; n < count; n++) {
    const seconds = rand(0.04, 0.07);
    const flap = filter(
      whiteNoise(sampleRate, seconds),
      sampleRate,
      "bandpass",
      700,
      1
    );
    for (let i = 0; i < flap.length; i++)
      flap[i] *= Math.sin((Math.PI * i) / flap.length);
    mixInto(samples, normalize(flap), sampleRate, n * gap, dbGain(rand(-4, 0)));
  }
  return samples;
};

/** Blood Drain: a heartbeat from 80 to 130 BPM (130 in the last 1 s), a breathing growl and bat wings. */
const renderLoop = (sampleRate: number, seconds: number): Samples => {
  const samples = growl(sampleRate, seconds);
  for (let i = 0; i < samples.length; i++) {
    const breath = Math.sin((Math.PI * i) / sampleRate / 1.6) ** 2;
    samples[i] *=
      dbGain(-12) * (0.3 + 0.7 * breath) * Math.min(1, i / sampleRate / 0.1);
  }
  for (let t = 0.05; t < seconds - 0.3;) {
    const share = t / seconds;
    const bpm = t > seconds - 1 ? 130 : along([80, 130], share);
    const level = dbGain(along([-2, 0], share));
    mixInto(samples, beat(sampleRate, 48), sampleRate, t, level);
    mixInto(
      samples,
      beat(sampleRate, 62),
      sampleRate,
      t + along([0.28, 0.2], share),
      level * 0.7
    );
    t += 60 / bpm;
  }
  for (let t = rand(0.5, 1.5); t < seconds - 1; t += rand(1.5, 3)) {
    mixInto(samples, wings(sampleRate), sampleRate, t, dbGain(-10));
  }
  return samples;
};

/** The bite: two jaw clicks 6 ms apart, a suction pull 400 → 2500 Hz with bubbles, then a dark heal swell. */
const renderStrike = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 1.3);
  for (const t of [0, 0.006]) {
    mixInto(
      samples,
      normalize(bandClick(sampleRate, 0.005, 2500, 1.5)),
      sampleRate,
      t
    );
  }
  mixInto(
    samples,
    thump(sampleRate, 110, 110, 1, 0.001, 0.02),
    sampleRate,
    0,
    dbGain(-4)
  );
  const pull = whiteNoise(sampleRate, 0.3);
  sweepFilter(pull, sampleRate, "bandpass", 400, 2500, 0.27, 4);
  for (let i = 0; i < pull.length; i++)
    pull[i] *= Math.min(1, i / sampleRate / 0.03);
  mixInto(
    samples,
    fadeOut(normalize(pull), sampleRate, 0.05),
    sampleRate,
    0.03,
    dbGain(-5)
  );
  for (let n = 0; n < 8; n++) {
    const seconds = rand(0.04, 0.09);
    mixInto(
      samples,
      bubble(sampleRate, rand(400, 1200), seconds),
      sampleRate,
      rand(0.05, 0.3),
      dbGain(-8)
    );
  }
  const swell = sweep(sampleRate, 0.85, 55, 65, 0.4);
  const dark = filter(whiteNoise(sampleRate, 0.85), sampleRate, "lowpass", 300);
  mixInto(swell, normalize(dark), sampleRate, 0, 0.3);
  for (let i = 0; i < swell.length; i++) {
    const t = i / sampleRate;
    swell[i] *= t < 0.4 ? t / 0.4 : Math.exp(-(t - 0.4) / 0.15);
  }
  mixInto(samples, drive(normalize(swell), 3), sampleRate, 0.25, dbGain(-6));
  mixInto(samples, beat(sampleRate, 48), sampleRate, 0.65, dbGain(-3));
  return samples;
};

/** Blood Drain: the loop plays while the drain is loaded. The strike layer plays on the crash of the drain hit. */
export const drainRecipe = (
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
      fadeOut(normalize(renderStrike(rate), tuning.strikePeakDb), rate, 0.1)
  );
