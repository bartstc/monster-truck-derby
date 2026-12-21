import { loopWeights } from "./loop-weights";

export interface RecordedLoopFile {
  url: string;
  /** The engine speed of the recording. */
  rpm: number;
}

export interface RecordedLoopsTuning {
  /** In ascending order of `rpm`. All files must have the same length, so that they stay aligned. An empty list turns the layer off. */
  loops: RecordedLoopFile[];
  /** The gain of the recorded layer. */
  volume: number;
  /** The share of the synthetic pulses that stays while the recorded layer plays. */
  synthShare: number;
  /** The most that a loop changes its pitch, as a share. Beyond it the next loop must take over. */
  maxPitchShare: number;
}

/**
 * The recorded loops of an engine. The two loops next to the rpm play together, each one with the pitch `rpm / loopRpm`.
 * AIDEV-NOTE: A loop that fails to load is skipped, and the synthesizer keeps playing.
 */
export class RecordedLoops {
  private readonly rpms: number[];
  private readonly gains: GainNode[] = [];
  private readonly sources: AudioBufferSourceNode[] = [];
  private readonly weights: Float32Array;
  private ready = false;
  private disposed = false;

  constructor(
    private readonly context: AudioContext,
    private readonly tuning: RecordedLoopsTuning,
    destination: AudioNode
  ) {
    this.rpms = tuning.loops.map((loop) => loop.rpm);
    this.weights = new Float32Array(tuning.loops.length);
    this.load(destination).catch(console.error);
  }

  get active(): boolean {
    return this.ready;
  }

  /** Call it one time for each frame. `load` is 0..1. The gains and the pitch glide in `seconds`. */
  update(rpm: number, level: number, seconds: number): void {
    if (!this.ready) return;
    const { maxPitchShare, volume } = this.tuning;
    loopWeights(rpm, this.rpms, this.weights);
    const time = this.context.currentTime;
    for (let i = 0; i < this.sources.length; i++) {
      const rate = rpm / this.rpms[i];
      const clamped = Math.min(
        1 + maxPitchShare,
        Math.max(1 - maxPitchShare, rate)
      );
      this.sources[i].playbackRate.setTargetAtTime(clamped, time, seconds);
      this.gains[i].gain.setTargetAtTime(
        this.weights[i] * volume * level,
        time,
        seconds
      );
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const source of this.sources) source.stop();
  }

  private async load(destination: AudioNode): Promise<void> {
    const buffers = await Promise.all(
      this.tuning.loops.map(async ({ url }) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Loop ${url}: ${response.status}`);
        return this.context.decodeAudioData(await response.arrayBuffer());
      })
    );
    if (this.disposed) return;
    for (const buffer of buffers) {
      const gain = new GainNode(this.context, { gain: 0 });
      const source = new AudioBufferSourceNode(this.context, {
        buffer,
        loop: true,
      });
      source.connect(gain).connect(destination);
      this.gains.push(gain);
      this.sources.push(source);
    }
    // One start time for all loops. They have the same length, so they stay aligned.
    const start = this.context.currentTime + 0.05;
    for (const source of this.sources) source.start(start);
    this.ready = true;
  }
}
