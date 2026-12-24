export interface MixerLevels {
  muted: boolean;
  /** 0..1, the positions of the sliders. */
  musicVolume: number;
  sfxVolume: number;
}

/** A change of a level takes about 3 times this long, so it makes no click. */
const SMOOTHING_SECONDS = 0.02;

/** The ear hears loudness on a curve, so half of the slider is about half as loud. */
const sliderGain = (volume: number): number => volume * volume;

const fadeTo = ({ gain, context }: GainNode, value: number): void => {
  gain.setTargetAtTime(value, context.currentTime, SMOOTHING_SECONDS);
};

/**
 * The one `AudioContext` of the page: `{music, sfx} → master → speakers`.
 * AIDEV-NOTE: It lives as long as the page, so music can continue between the screens. It has no `dispose()`.
 */
export class Mixer {
  readonly context = new AudioContext();
  readonly music = new GainNode(this.context);
  private readonly sfx = new GainNode(this.context);
  private readonly master = new GainNode(this.context);

  constructor(levels: Readonly<MixerLevels>) {
    this.music.gain.value = sliderGain(levels.musicVolume);
    this.sfx.gain.value = sliderGain(levels.sfxVolume);
    this.master.gain.value = levels.muted ? 0 : 1;
    this.music.connect(this.master);
    this.sfx.connect(this.master);
    this.master.connect(this.context.destination);
    // AIDEV-NOTE: A browser permits sound only after an input, and the title screen gets the first one. For a finger, the
    // permission comes when it goes up, so `pointerdown` alone is not sufficient on a phone.
    window.addEventListener("keydown", this.resume, true);
    window.addEventListener("pointerdown", this.resume, true);
    window.addEventListener("pointerup", this.resume, true);
    window.addEventListener("click", this.resume, true);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  setLevels(levels: Readonly<MixerLevels>): void {
    fadeTo(this.music, sliderGain(levels.musicVolume));
    fadeTo(this.sfx, sliderGain(levels.sfxVolume));
    fadeTo(this.master, levels.muted ? 0 : 1);
  }

  /** The effects of one match. The owner disconnects the bus at the end, and that stops all its sounds. */
  createSfxBus(): SfxBus {
    return new SfxBus(this.context, this.sfx);
  }

  private readonly resume = (): void => {
    if (this.context.state === "running") return;
    this.context.resume().catch(console.error);
  };

  /** The frame loop stops in a hidden tab, so the last tone would continue. */
  private readonly onVisibility = (): void => {
    if (document.hidden) this.context.suspend().catch(console.error);
    else this.resume();
  };
}

export class SfxBus {
  readonly input: GainNode;

  constructor(
    readonly context: AudioContext,
    output: AudioNode
  ) {
    this.input = new GainNode(context);
    this.input.connect(output);
  }

  /** A pause makes the effects silent, but it does not stop the context, because the music must continue. */
  setPaused(paused: boolean): void {
    fadeTo(this.input, paused ? 0 : 1);
  }

  dispose(): void {
    this.input.disconnect();
  }
}
