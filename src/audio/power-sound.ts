import type powerSoundsData from "@/data/power-sounds.json";

import { loadSample } from "./load-sample";
import { dbGain, type Samples } from "./power-synth";

/** The common values of a power sound in `power-sounds.json`. */
export type PowerSoundTuning = (typeof powerSoundsData)["cryo"];

/** What a power sounds like: a loop while the power is loaded or active, and a layer on the crash of the strike. */
export interface PowerRecipe {
  volume: number;
  takes: { loop: number; strike: number };
  /** The fade of the loop at an end without a strike. */
  fadeSeconds: number;
  hearingMeters: number;
  /** The share of the loudness of a strike at `hearingMeters` or farther. */
  farLoudness: number;
  /** The gain of the strike layer, in dB. The limiter catches its peaks, so a gain above 0 makes it denser. */
  strikeDb: number;
  renderLoop?: (sampleRate: number) => Samples;
  /** Without it and without `samples`, a strike plays only the normal crash. */
  renderStrike?: (sampleRate: number) => Samples;
  /** A second layer with the distance, at the same gain: a hit on the spikes of Nomad, the backfire of Bully, the warning of Demolisher, the cut of Gladiator, and the crack of Shatter. */
  renderExtra?: (sampleRate: number) => Samples;
  /** A third layer with the distance: the blades of Gladiator go in. */
  renderEnd?: (sampleRate: number) => Samples;
  /** Full Send: files in place of the two renders, one for each take. `loopDb` is the gain of the loop. */
  samples?: { loop: string[]; strike: string[]; loopDb: number };
  /** Full Send: the power of the player is ready again, and a stun or a freeze stopped the charge. */
  renderReady?: (sampleRate: number) => Samples;
  renderStopped?: (sampleRate: number) => Samples;
}

/** The recipe of a power with the common values of `power-sounds.json`. */
export const recipeOf = (
  tuning: Readonly<PowerSoundTuning>,
  renderLoop?: (sampleRate: number) => Samples,
  renderStrike?: (sampleRate: number) => Samples
): PowerRecipe => ({
  volume: tuning.volume,
  takes: tuning.takes,
  fadeSeconds: tuning.fadeSeconds,
  hearingMeters: tuning.hearingMeters,
  farLoudness: tuning.farLoudness,
  strikeDb: tuning.strikeDb,
  renderLoop,
  renderStrike,
});

/**
 * The sounds of one power: a loop while the power of the player is loaded or active, and a strike layer for each
 * strike. The crash of a strike is the normal crash.
 * AIDEV-NOTE: A render takes up to 50 ms, so the constructor renders `takes` of each sound. No render in a match.
 */
export class PowerSound {
  private readonly output: GainNode;
  private readonly loops: AudioBuffer[];
  private readonly strikes: AudioBuffer[];
  private readonly extras: AudioBuffer[];
  private readonly ends: AudioBuffer[];
  private readonly ready: AudioBuffer | null;
  private readonly stopped: AudioBuffer | null;
  private take = 0;
  private active = false;
  private loop: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  constructor(
    private readonly context: AudioContext,
    destination: AudioNode,
    private readonly recipe: PowerRecipe
  ) {
    const rate = context.sampleRate;
    const { renderLoop, renderStrike, renderExtra } = recipe;
    const { renderEnd, renderReady, renderStopped } = recipe;
    this.loops = renderLoop
      ? Array.from({ length: recipe.takes.loop }, () =>
          this.buffer(renderLoop(rate))
        )
      : [];
    this.ready = renderReady ? this.buffer(renderReady(rate)) : null;
    this.stopped = renderStopped ? this.buffer(renderStopped(rate)) : null;
    this.strikes = renderStrike
      ? Array.from({ length: recipe.takes.strike }, () =>
          this.buffer(renderStrike(rate))
        )
      : [];
    this.extras = renderExtra
      ? Array.from({ length: recipe.takes.strike }, () =>
          this.buffer(renderExtra(rate))
        )
      : [];
    this.ends = renderEnd ? [this.buffer(renderEnd(rate))] : [];
    if (recipe.samples) {
      const { loop, strike } = recipe.samples;
      this.load(loop.slice(0, recipe.takes.loop), this.loops);
      this.load(strike.slice(0, recipe.takes.strike), this.strikes);
    }
    this.output = new GainNode(context, { gain: recipe.volume });
    this.output
      .connect(
        new DynamicsCompressorNode(context, {
          threshold: -2,
          knee: 0,
          ratio: 20,
          attack: 0.001,
          release: 0.1,
        })
      )
      .connect(destination);
  }

  /** Call it one time for each frame. `active` is true while the power of the player is loaded or active. */
  update(active: boolean, muted: boolean): void {
    if (active && !this.active && !muted) this.startLoop();
    if ((!active || muted) && this.loop) this.stop(this.recipe.fadeSeconds);
    this.active = active;
  }

  /** A strike `distance` m from the player: the strike layer, quieter with the distance. */
  strike(distance: number, muted: boolean): void {
    this.playFar(this.strikes, distance, muted);
  }

  /** The second layer, `distance` m from the player. */
  extra(distance: number, muted: boolean): void {
    this.playFar(this.extras, distance, muted);
  }

  /** The third layer, `distance` m from the player. */
  end(distance: number, muted: boolean): void {
    this.playFar(this.ends, distance, muted);
  }

  private playFar(
    takes: readonly AudioBuffer[],
    distance: number,
    muted: boolean
  ): void {
    if (muted || takes.length === 0) return;
    const { hearingMeters, farLoudness, strikeDb } = this.recipe;
    const near = 1 - Math.min(1, distance / hearingMeters);
    const gain = new GainNode(this.context, {
      gain: dbGain(strikeDb) * (farLoudness + (1 - farLoudness) * near),
    });
    gain.connect(this.output);
    this.play(this.next(takes), gain);
  }

  /** One short sound of the player, if the power has it. */
  playOnce(name: "ready" | "stopped", muted: boolean): void {
    const buffer = this[name];
    if (!muted && buffer) this.play(buffer, this.output);
  }

  /** Stops the loop in `fadeSeconds`. The strike of the player stops it in 20 ms, under the crash. */
  stop(fadeSeconds = 0.02): void {
    if (!this.loop) return;
    const { source, gain } = this.loop;
    const now = this.context.currentTime;
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
    source.stop(now + fadeSeconds + 0.01);
    this.loop = null;
  }

  dispose(): void {
    this.stop();
    this.output.disconnect();
  }

  private startLoop(): void {
    this.stop();
    if (this.loops.length === 0) return;
    const gain = new GainNode(this.context, {
      gain: dbGain(this.recipe.samples?.loopDb ?? 0),
    });
    gain.connect(this.output);
    const source = this.play(this.next(this.loops), gain);
    this.loop = { source, gain };
  }

  /** The takes play in turn, so the same take does not play two times in a row. */
  private next(takes: readonly AudioBuffer[]): AudioBuffer {
    this.take += 1;
    return takes[this.take % takes.length];
  }

  /** The files are ready some moments after the constructor. Before that, the sound is silent. */
  private load(urls: readonly string[], into: AudioBuffer[]): void {
    for (const url of urls) {
      loadSample(this.context, url)
        .then((buffer) => into.push(buffer))
        .catch((error: unknown) => console.error(error));
    }
  }

  private buffer(samples: Samples): AudioBuffer {
    const buffer = new AudioBuffer({
      length: samples.length,
      sampleRate: this.context.sampleRate,
    });
    buffer.copyToChannel(samples, 0);
    return buffer;
  }

  private play(buffer: AudioBuffer, into: AudioNode): AudioBufferSourceNode {
    const source = new AudioBufferSourceNode(this.context, { buffer });
    source.connect(into);
    source.start();
    return source;
  }
}
