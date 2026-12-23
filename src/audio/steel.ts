import {
  createSamples,
  dbGain,
  normalize,
  rand,
  type Samples,
} from "./power-synth";

/** A group of the free vibrations of a steel part. */
export interface Steel {
  count: number;
  /** The range of the frequencies. More modes are at the low end. */
  hz: readonly [number, number];
  /** The decay of the lowest mode, in seconds. Higher modes stop faster, as in real steel. */
  tau: number;
  /** How much of its level a mode loses for each octave above the lowest one. */
  slopeDb: number;
}

/**
 * One blow on a steel part: a sum of damped modes at random frequencies.
 * AIDEV-NOTE: The modes must have no common fundamental. A comb filter gives a harmonic series, which sounds like a synth.
 */
export const strikeSteel = (
  sampleRate: number,
  { count, hz: [low, high], tau, slopeDb }: Steel,
  size = 1
): Samples => {
  const samples = createSamples(sampleRate, tau * 5);
  for (let i = 0; i < count; i++) {
    const share = ((i + Math.random()) / count) ** 1.25;
    const octaves = share * Math.log2(high / low);
    const hz = (low * 2 ** octaves) / size;
    const decay = tau * 2 ** (-0.55 * octaves) * rand(0.6, 1.3);
    // A two-pole resonator, because it is faster than a sine for each sample.
    const radius = Math.exp(-1 / (decay * sampleRate));
    const angle = (2 * Math.PI * hz) / sampleRate;
    if (angle > 2.8) continue;
    const a1 = 2 * radius * Math.cos(angle);
    const a2 = -radius * radius;
    let y2 = 0;
    let y1 = dbGain(-slopeDb * octaves + rand(-5, 3)) * Math.sin(angle);
    if (Math.random() < 0.5) y1 = -y1;
    const end = Math.min(samples.length, Math.ceil(decay * 7 * sampleRate));
    for (let j = 1; j < end; j++) {
      samples[j] += y1;
      const y = a1 * y1 + a2 * y2;
      y2 = y1;
      y1 = y;
    }
  }
  return normalize(samples);
};
