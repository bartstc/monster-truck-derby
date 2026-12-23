import type trapSoundData from "@/data/trap-sound.json";

import { BurningSound } from "./burning-sound";
import {
  createSamples,
  envelope,
  fadeOut,
  mixInto,
  normalize,
  rand,
  type Samples,
  sweepFilter,
  whiteNoise,
} from "./power-synth";
import { strikeSteel } from "./steel";

export type TrapSoundTuning = typeof trapSoundData;

/** Some steel points that hit the truck one after the other. The crash of the wall plays below it. */
const renderSpikes = (
  sampleRate: number,
  { spikes }: Readonly<TrapSoundTuning>
): Samples => {
  const { count, minHz, maxHz, tauSeconds, slopeDb, blows } = spikes;
  const steel = {
    count,
    hz: [minHz, maxHz],
    tau: tauSeconds,
    slopeDb,
  } as const;
  const samples = createSamples(
    sampleRate,
    spikes.spreadSeconds + tauSeconds * 5
  );
  for (let i = 0; i < blows; i++) {
    const at = i === 0 ? 0 : rand(0, spikes.spreadSeconds);
    const blow = strikeSteel(sampleRate, steel, rand(0.8, 1.3));
    mixInto(samples, blow, sampleRate, at, i === 0 ? 1 : rand(0.4, 0.8));
  }
  return normalize(samples, spikes.gainDb);
};

/** The fire takes a truck: a whoosh of noise that gets darker. */
const renderIgnite = (
  sampleRate: number,
  { ignite }: Readonly<TrapSoundTuning>
): Samples => {
  const { seconds, fromHz, toHz, attackSeconds, tauSeconds } = ignite;
  const samples = sweepFilter(
    whiteNoise(sampleRate, seconds),
    sampleRate,
    "bandpass",
    fromHz,
    toHz,
    seconds,
    0.8
  );
  envelope(samples, sampleRate, attackSeconds, tauSeconds);
  return normalize(samples, ignite.gainDb);
};

/** A lit barrel: a hiss that gets higher until the explosion. The explosion is a sound of `TruckSounds`. */
const renderFuse = (
  sampleRate: number,
  { fuse }: Readonly<TrapSoundTuning>
): Samples => {
  const { seconds, fromHz, toHz } = fuse;
  const samples = sweepFilter(
    whiteNoise(sampleRate, seconds),
    sampleRate,
    "bandpass",
    fromHz,
    toHz,
    seconds,
    1.5
  );
  return normalize(fadeOut(samples, sampleRate, 0.02), fuse.gainDb);
};

/**
 * The sounds of the arena traps: the fire of each pit and of each truck that burns from a pit, the spikes, the ignition
 * and the fuse of a barrel.
 * AIDEV-NOTE: All buffers render in the constructor, so create it at the start of a match and not in a frame.
 */
export class TrapSound {
  /** First one voice for each pit, then one for each truck. */
  private readonly fire: BurningSound | null;
  private readonly spikes: AudioBuffer[];
  private readonly ignite: AudioBuffer[];
  private readonly fuse: AudioBuffer[];

  constructor(
    private readonly context: AudioContext,
    private readonly destination: AudioNode,
    private readonly tuning: Readonly<TrapSoundTuning>,
    private readonly pits: readonly Readonly<{ x: number; z: number }>[],
    truckCount: number
  ) {
    this.fire =
      pits.length > 0
        ? new BurningSound(
            context,
            destination,
            tuning.fire,
            pits.length + truckCount
          )
        : null;
    this.spikes = this.renderTakes(renderSpikes);
    this.ignite = this.renderTakes(renderIgnite);
    this.fuse = this.renderTakes(renderFuse);
  }

  /** Call it in each frame. `x` and `z` are the position of the player. */
  updatePits(x: number, z: number, silent: boolean): void {
    if (!this.fire) return;
    for (let i = 0; i < this.pits.length; i++) {
      const pit = this.pits[i];
      this.fire.update(i, !silent, Math.hypot(pit.x - x, pit.z - z));
    }
  }

  /** Call it one time for each truck and frame. `distance` is from the player, in m. */
  updateTruck(index: number, burning: boolean, distance: number): void {
    this.fire?.update(this.pits.length + index, burning, distance);
  }

  /** A truck hits the spikes, or starts to burn in a pit. */
  hit(trap: "pit" | "spikes", distance: number, muted: boolean): void {
    this.play(trap === "spikes" ? this.spikes : this.ignite, distance, muted);
  }

  /** The fuse of a barrel starts. */
  lit(distance: number, muted: boolean): void {
    this.play(this.fuse, distance, muted);
  }

  dispose(): void {
    this.fire?.dispose();
  }

  private play(
    takes: readonly AudioBuffer[],
    distance: number,
    muted: boolean
  ): void {
    if (muted || this.context.state !== "running") return;
    const { hearingMeters, farLoudness } = this.tuning;
    const near = Math.max(0, 1 - distance / hearingMeters);
    const source = new AudioBufferSourceNode(this.context, {
      buffer: takes[Math.floor(Math.random() * takes.length)],
    });
    const gain = new GainNode(this.context, {
      gain: farLoudness + (1 - farLoudness) * near,
    });
    source.connect(gain).connect(this.destination);
    source.onended = () => {
      gain.disconnect();
    };
    source.start();
  }

  private renderTakes(
    render: (sampleRate: number, tuning: Readonly<TrapSoundTuning>) => Samples
  ): AudioBuffer[] {
    const { sampleRate } = this.context;
    return Array.from({ length: this.tuning.takes }, () => {
      const samples = render(sampleRate, this.tuning);
      const buffer = new AudioBuffer({ length: samples.length, sampleRate });
      buffer.copyToChannel(samples, 0);
      return buffer;
    });
  }
}
