export interface EngineLoopTuning {
  /** One bank of a V8 is quieter. This gives the slow, uneven rumble. The other bank has 1. */
  weakBankLoudness: number;
  /** The random change of the loudness of each pulse, 0..1. */
  loudnessJitter: number;
  /** The random delay of each pulse, as a share of the time between two pulses. */
  timeJitterShare: number;
  /** The rise and the decay of a pulse, as a share of the time between two pulses. */
  attackShare: number;
  decayShare: number;
  /** Each pulse rings in the pipe with this number of cycles between two pulses. Without it, the pulses flap. */
  ringCycles: number;
  /** 0 is a pure pulse. 1 is a pure ring. */
  ringShare: number;
}

export interface EngineLoop {
  /** The exhaust pulses. */
  pulses: Float32Array<ArrayBuffer>;
  /** The noise of the gas, with the same rhythm. */
  noise: Float32Array<ArrayBuffer>;
}

/** The loop has the correct pitch for this engine speed. */
export const LOOP_RPM = 1500;

// Many different cycles, so that the ear does not hear a constant buzz.
const CYCLES = 32;
/** The firing order 1-8-4-3-6-5-7-2 of a V8 with a cross-plane crankshaft. True is the left bank. */
const LEFT_BANK = [true, false, false, true, false, true, true, false];
const PULSE_INTERVALS = 4;

/** Removes the constant part, and scales the largest value to 1. */
const normalize = (samples: Float32Array): void => {
  let sum = 0;
  for (const sample of samples) sum += sample;
  const mean = sum / samples.length;
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample - mean));
  for (let i = 0; i < samples.length; i++) {
    samples[i] = (samples[i] - mean) / peak;
  }
};

/** Makes a seamless loop of single exhaust pulses. `random` gives numbers in [0, 1). */
export const createEngineLoop = (
  sampleRate: number,
  tuning: EngineLoopTuning,
  random: () => number
): EngineLoop => {
  // Two turns of the crankshaft are one cycle.
  const interval = (sampleRate * 120) / LOOP_RPM / LEFT_BANK.length;
  const count = CYCLES * LEFT_BANK.length;
  const length = Math.round(interval * count);
  const pulses = new Float32Array(length);
  const noise = new Float32Array(length);

  for (let n = 0; n < count; n++) {
    const bank = LEFT_BANK[n % LEFT_BANK.length] ? 1 : tuning.weakBankLoudness;
    const loudness = bank * (1 - tuning.loudnessJitter * random());
    const start = Math.round(
      (n + tuning.timeJitterShare * random()) * interval
    );
    for (let i = 0; i < interval * PULSE_INTERVALS; i++) {
      const time = i / interval;
      const envelope =
        loudness *
        (1 - Math.exp(-time / tuning.attackShare)) *
        Math.exp(-time / tuning.decayShare) *
        (1 -
          tuning.ringShare +
          tuning.ringShare * Math.cos(2 * Math.PI * tuning.ringCycles * time));
      // A pulse at the end continues at the start, so the loop has no click.
      const index = (start + i) % length;
      pulses[index] += envelope;
      noise[index] += envelope * (random() * 2 - 1);
    }
  }
  normalize(pulses);
  normalize(noise);
  return { pulses, noise };
};
