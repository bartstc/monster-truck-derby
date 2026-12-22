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
  rand,
  type Samples,
  sweep,
  sweepFilter,
  thump,
  wander,
  whiteNoise,
} from "./power-synth";

/** Sting: a low turbine that rises by one octave, with a hollow whistle and air. It trembles faster to the end. */
const renderLoop = (sampleRate: number, seconds: number): Samples => {
  const samples = createSamples(sampleRate, seconds);
  // The body: two saws that are close together, without their high part
  const from = rand(78, 84);
  for (const detune of [1, 1.012]) {
    const hz = from * detune;
    const saw = sweep(sampleRate, seconds, hz, hz * 2, seconds, "saw");
    mixInto(samples, saw, sampleRate, 0, 0.5);
  }
  const body = drive(
    normalize(filter(samples, sampleRate, "lowpass", 480)),
    2.5
  );
  // The whistle stays below 700 Hz, so that it is not thin.
  const whistle = wander(
    sweep(sampleRate, seconds, 330, 660, seconds, "triangle"),
    sampleRate,
    7,
    4
  );
  mixInto(body, whistle, sampleRate, 0, dbGain(-11));
  const air = sweepFilter(
    whiteNoise(sampleRate, seconds),
    sampleRate,
    "bandpass",
    350,
    1000,
    seconds,
    1.2
  );
  mixInto(body, normalize(air), sampleRate, 0, dbGain(-10));
  let phase = 0;
  for (let i = 0; i < body.length; i++) {
    const t = i / sampleRate;
    phase += along([8, 15], t / seconds) / sampleRate;
    const tremble = 0.8 + 0.2 * Math.sin(2 * Math.PI * phase);
    body[i] *=
      tremble * Math.min(1, t / 0.08) * dbGain(along([-5, 0], t / seconds));
  }
  return body;
};

/** The release: a short dry crack with a low punch, then a fast burst of air whose pitch falls. */
const renderStrike = (sampleRate: number): Samples => {
  const samples = createSamples(sampleRate, 0.6);
  const crack = createSamples(sampleRate, 0.3);
  mixInto(
    crack,
    normalize(bandClick(sampleRate, 0.012, rand(800, 1000), 0.8)),
    sampleRate,
    0
  );
  mixInto(crack, thump(sampleRate, 170, 58, 0.03, 0.001, 0.05), sampleRate, 0);
  mixInto(samples, drive(normalize(crack), 4), sampleRate, 0);
  const air = sweepFilter(
    whiteNoise(sampleRate, 0.5),
    sampleRate,
    "bandpass",
    1500,
    380,
    0.3,
    0.9
  );
  mixInto(
    samples,
    envelope(normalize(air), sampleRate, 0.012, 0.09),
    sampleRate,
    0.025,
    dbGain(-3)
  );
  return samples;
};

/** Sting: the loop plays while the hit is loaded. The strike plays on the crash of a hit from the side or the rear. */
export const stingRecipe = (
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
        normalize(drive(normalize(renderStrike(rate)), 2), tuning.strikePeakDb),
        rate,
        0.05
      )
  );
