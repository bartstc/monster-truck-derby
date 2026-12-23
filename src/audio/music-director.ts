import { loadSample } from "./load-sample";
import {
  FULL_HEAT_HITS,
  type IntensityTuning,
  intensityOf,
  type Level,
  LevelPicker,
  type MusicState,
} from "./music-intensity";

export type TrackName = "menu" | "arena";

interface Tone {
  lowpassHz: number;
  gainDb: number;
}

interface Track {
  /** The file without its extension. It has the opening, the loop, and the start of the loop again. */
  url: string;
  /** 0 for a track without an opening. */
  openingSeconds: number;
  loopSeconds: number;
}

/** The shape of `src/data/music.json`. */
export interface MusicTuning {
  tracks: Record<TrackName, Track>;
  mix: {
    /** 0..1, the level of all music before the slider. */
    volume: number;
    pauseLowpassHz: number;
    pauseGainDb: number;
    /** The player is eliminated, but the match continues. */
    spectateLowpassHz: number;
  };
  /** The menu track has no levels. */
  menu: Tone;
  /** A more intense match has brighter and louder music. */
  levels: Record<Level, Tone>;
  intensity: IntensityTuning;
  fades: { levelSeconds: number; stopSeconds: number; pauseSeconds: number };
}

// AIDEV-NOTE: The loop points are this much after the musical seam, so the delay of a codec makes no gap.
const SEAM_OFFSET_SECONDS = 0.1;

interface Playing {
  name: TrackName;
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  /** Only for the fade at the end. */
  output: GainNode;
  /** The last targets of the filter and the gain. */
  filterHz: number;
  gainValue: number;
}

/** Safari before 18.4 does not decode Opus in Ogg, so it gets the AAC file. */
const loadTrack = (context: AudioContext, url: string): Promise<AudioBuffer> =>
  loadSample(context, `${url}.ogg`).catch(() =>
    loadSample(context, `${url}.m4a`)
  );

/**
 * Plays the music of the page, one track at a time: `track → filter → gain → output → destination`.
 * Each track has its own nodes, so a new track does not change the sound of the one that fades out.
 * AIDEV-NOTE: The time comes from the audio clock, never from the sim. The music has no effect on the match.
 */
export class MusicDirector {
  private readonly picker: LevelPicker;
  private readonly buffers = new Map<TrackName, Promise<AudioBuffer>>();
  private playing: Playing | null = null;
  /** A new number cancels a start that still waits for its file. */
  private request = 0;
  /** The context times of the last hits near the player. */
  private readonly hitTimes = new Float64Array(FULL_HEAT_HITS).fill(-Infinity);
  private nextHit = 0;
  private lastHitTime = -Infinity;
  private level: Level = "calm";
  private paused = false;
  private spectating = false;

  constructor(
    private readonly context: AudioContext,
    private readonly destination: AudioNode,
    private readonly tuning: MusicTuning
  ) {
    this.picker = new LevelPicker(tuning.intensity);
  }

  /** Loads a track, so it can start without a delay. After an error, the next call tries again. */
  load(name: TrackName): Promise<AudioBuffer> {
    const loaded = this.buffers.get(name);
    if (loaded) return loaded;
    const buffer = loadTrack(this.context, this.tuning.tracks[name].url);
    buffer.catch(() => this.buffers.delete(name));
    this.buffers.set(name, buffer);
    return buffer;
  }

  /** Continues the menu track if it plays. If not, it starts. */
  async startMenu(): Promise<void> {
    if (this.playing?.name !== "menu") await this.start("menu");
  }

  /** Starts the arena track from its opening. */
  startArena(): Promise<void> {
    this.picker.reset();
    this.hitTimes.fill(-Infinity);
    this.lastHitTime = -Infinity;
    this.level = "calm";
    this.spectating = false;
    return this.start("arena");
  }

  /** Fades the music out. You can call this more than once. */
  stop(): void {
    this.request += 1;
    if (!this.playing) return;
    const { source, output } = this.playing;
    this.playing = null;
    const now = this.context.currentTime;
    const end = now + this.tuning.fades.stopSeconds;
    output.gain.setValueAtTime(1, now);
    output.gain.linearRampToValueAtTime(0, end);
    source.stop(end);
    source.onended = () => output.disconnect();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.updateOutput(this.tuning.fades.pauseSeconds);
  }

  /** A hit between two trucks. Only the hits near the player count. */
  hit(distance: number): void {
    const { heatRadius, heatGapSeconds } = this.tuning.intensity;
    const now = this.context.currentTime;
    if (distance > heatRadius) return;
    if (now - this.lastHitTime < heatGapSeconds) return;
    this.lastHitTime = now;
    this.hitTimes[this.nextHit] = now;
    this.nextHit = (this.nextHit + 1) % this.hitTimes.length;
  }

  /** Selects the level. Call it some times each second. */
  update(state: Readonly<MusicState>): void {
    const { intensity, fades } = this.tuning;
    const now = this.context.currentTime;
    this.spectating = state.health <= 0;
    this.level = this.picker.update(
      intensityOf(state, this.recentHits(now), intensity),
      now
    );
    this.updateOutput(fades.levelSeconds);
  }

  /** Fades the current track out, and plays the new one as soon as its file is ready. */
  private async start(name: TrackName): Promise<void> {
    this.stop();
    const { request } = this;
    const buffer = await this.load(name);
    if (request === this.request) this.play(name, buffer);
  }

  private play(name: TrackName, buffer: AudioBuffer): void {
    const { context } = this;
    const { openingSeconds, loopSeconds } = this.tuning.tracks[name];
    const loopStart = openingSeconds + SEAM_OFFSET_SECONDS;
    const source = new AudioBufferSourceNode(context, {
      buffer,
      loop: true,
      loopStart,
      loopEnd: loopStart + loopSeconds,
    });
    const filterHz = this.lowpassHz(name);
    const gainValue = this.gainOf(name);
    const filter = new BiquadFilterNode(context, { frequency: filterHz });
    const gain = new GainNode(context, { gain: gainValue });
    const output = new GainNode(context);
    source
      .connect(filter)
      .connect(gain)
      .connect(output)
      .connect(this.destination);
    source.start();
    this.playing = { name, source, filter, gain, output, filterHz, gainValue };
  }

  private toneOf(name: TrackName): Tone {
    const { menu, levels } = this.tuning;
    if (name === "menu") return menu;
    return levels[this.spectating ? "calm" : this.level];
  }

  private lowpassHz(name: TrackName): number {
    const { mix } = this.tuning;
    let hz = this.toneOf(name).lowpassHz;
    if (name === "arena" && this.spectating) {
      hz = Math.min(hz, mix.spectateLowpassHz);
    }
    return this.paused ? Math.min(hz, mix.pauseLowpassHz) : hz;
  }

  private gainOf(name: TrackName): number {
    const { mix } = this.tuning;
    const db = this.toneOf(name).gainDb + (this.paused ? mix.pauseGainDb : 0);
    return mix.volume * 10 ** (db / 20);
  }

  /** The filter and the gain for the level, the pause, an eliminated player and the tuning panel. */
  private updateOutput(seconds: number): void {
    const { playing } = this;
    if (!playing) return;
    const hz = this.lowpassHz(playing.name);
    const gain = this.gainOf(playing.name);
    const now = this.context.currentTime;
    // After 3 time constants the change is almost complete.
    if (hz !== playing.filterHz) {
      playing.filterHz = hz;
      playing.filter.frequency.setTargetAtTime(hz, now, seconds / 3);
    }
    if (gain !== playing.gainValue) {
      playing.gainValue = gain;
      playing.gain.gain.setTargetAtTime(gain, now, seconds / 3);
    }
  }

  private recentHits(now: number): number {
    let count = 0;
    for (const time of this.hitTimes) {
      if (now - time < this.tuning.intensity.heatSeconds) count += 1;
    }
    return count;
  }
}
