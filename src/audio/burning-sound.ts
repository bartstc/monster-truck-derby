import type burningSoundData from "@/data/burning-sound.json";

import { addCrackle } from "./ignite-sound";
import { createSamples, normalize } from "./power-synth";

export type BurningSoundTuning = typeof burningSoundData;

interface Voice {
  gain: GainNode;
  /** The last gain, so a frame without a change does nothing. */
  level: number;
}

/**
 * The crackle of the burning trucks (Ignite). Each truck has one voice, which is louder near the player.
 * AIDEV-NOTE: The voices share one buffer and always run, with a gain of 0 for a truck that does not burn. Thus a new
 * fire allocates nothing. Each voice starts at a different place in the buffer, so two fires do not sound the same.
 */
export class BurningSound {
  private readonly voices: Voice[];
  private readonly sources: AudioBufferSourceNode[] = [];

  constructor(
    private readonly context: AudioContext,
    destination: AudioNode,
    private readonly tuning: Readonly<BurningSoundTuning>,
    count: number
  ) {
    const { sampleRate } = context;
    const { seconds, rate, minHz, maxHz, peakDb } = tuning;
    const samples = createSamples(sampleRate, seconds);
    // The last click ends before the end of the buffer, so the loop has no audible seam.
    addCrackle(
      samples,
      sampleRate,
      0,
      seconds - 0.12,
      [minHz, maxHz],
      () => rate,
      0
    );
    normalize(samples, peakDb);
    const buffer = new AudioBuffer({ length: samples.length, sampleRate });
    buffer.copyToChannel(samples, 0);
    this.voices = Array.from({ length: count }, (_, i) => {
      const gain = new GainNode(context, { gain: 0 });
      const source = new AudioBufferSourceNode(context, { buffer, loop: true });
      source.connect(gain).connect(destination);
      source.start(0, (seconds * i) / count);
      this.sources.push(source);
      return { gain, level: 0 };
    });
  }

  /** Call it one time for each truck and frame. `distance` is from the player, in m. */
  update(index: number, burning: boolean, distance: number): void {
    const { hearingMeters, smoothingSeconds } = this.tuning;
    const voice = this.voices[index];
    const near = burning ? Math.max(0, 1 - distance / hearingMeters) : 0;
    // Steps of 1/32 keep the number of gain changes low.
    const level = Math.ceil(near * 32) / 32;
    if (level === voice.level) return;
    voice.level = level;
    voice.gain.gain.setTargetAtTime(
      level,
      this.context.currentTime,
      smoothingSeconds
    );
  }

  dispose(): void {
    for (const source of this.sources) source.stop();
    for (const { gain } of this.voices) gain.disconnect();
  }
}
