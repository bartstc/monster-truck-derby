import { loadSample } from "./load-sample";

/** Recorded crashes. Each list is a tier: a hit plays one file of its tier at random. */
export interface ImpactSamples {
  light: string[];
  medium: string[];
  heavy: string[];
  wall: string[];
  wallHeavy: string[];
  /** A hit with this impulse or more uses the next tier. */
  mediumImpulse: number;
  heavyImpulse: number;
  wallHeavyImpulse: number;
  volume: number;
  /** The share of the synthetic layers that stays when the samples play. */
  synthShare: number;
}

const TIERS = ["light", "medium", "heavy", "wall", "wallHeavy"] as const;
type SampleTier = (typeof TIERS)[number];

/** The data in `src/data/impact-sound.json`. */
export interface ImpactSoundTuning {
  volume: number;
  /** A new sound is not played if this number of layers already plays. */
  maxVoices: number;
  /** The length of the echo of the arena. */
  reverbSeconds: number;
  reverbShare: number;
  /** The saturation of the sum. A larger value is rougher and louder. */
  drive: number;
  /** The low boom: a pitch fall. */
  boomStartHz: number;
  boomEndHz: number;
  boomSeconds: number;
  /** The resonances of the sheet metal. Not harmonic, so they sound like metal and not like a note. */
  metalHz: number[];
  metalQ: number;
  metalSeconds: number;
  /** Each hit changes its pitch at random by up to this value. */
  pitchSemitones: number;
  /** Small parts that fall after a hit. */
  debrisSeconds: number;
  debrisPerSecond: number;
  /** A hit with a larger impulse also has glass. */
  glassImpulse: number;
  /** A hit with this impulse plays at full volume. */
  hitImpulseForFull: number;
  /** A hit this far (m) from the player has the loudness `farLoudness`. A nearer hit is louder. */
  hearingMeters: number;
  farLoudness: number;
  /** The suspension and the frame. Lower than the metal of a hit. */
  landingMetalHz: number[];
  /** In m/s. A slower landing makes no sound. */
  landingMinFallSpeed: number;
  landingFullFallSpeed: number;
  samples: ImpactSamples;
}

const NOISE_SECONDS = 2;
const CURVE_POINTS = 1025;

const clampShare = (value: number): number => Math.min(1, Math.max(0, value));

/** Short clicks at random times, for debris and glass. */
const createCrackle = (
  sampleRate: number,
  seconds: number,
  perSecond: number
): Float32Array<ArrayBuffer> => {
  const samples = new Float32Array(Math.round(sampleRate * seconds));
  const clicks = Math.round(seconds * perSecond);
  for (let n = 0; n < clicks; n++) {
    // More clicks at the start, as the parts fall and then stop.
    const at = Math.floor(Math.random() ** 2 * samples.length);
    const loudness = 0.3 + Math.random() * 0.7;
    const width = 20 + Math.floor(Math.random() * 80);
    for (let i = 0; i < width && at + i < samples.length; i++) {
      samples[at + i] += loudness * (Math.random() * 2 - 1) * (1 - i / width);
    }
  }
  return samples;
};

/**
 * Crashes and landings, made in code. Each sound has layers:
 * a sharp transient, a low boom with distortion, ringing sheet metal, debris, and the echo of the arena.
 * AIDEV-NOTE: The transient and the metal make the sound hard. Without them, a landing sounds soft, like a fall on a bed.
 */
export class ImpactSound {
  private readonly context = new AudioContext();
  private readonly noise: AudioBuffer;
  private readonly debris: AudioBuffer;
  /** All layers go here: saturation → compressor → volume, with a reverb send. */
  private readonly bus: GainNode;
  private readonly output: GainNode;
  private voices = 0;
  /** Empty until the files load. A tier that fails to load stays empty, and only the synthesizer plays. */
  private readonly samples: Record<SampleTier, AudioBuffer[]> = {
    light: [],
    medium: [],
    heavy: [],
    wall: [],
    wallHeavy: [],
  };
  /** The samples skip the saturation, because they are already rough. */
  private readonly sampleBus: GainNode;

  constructor(private readonly tuning: ImpactSoundTuning) {
    const { context } = this;
    const rate = context.sampleRate;
    this.noise = this.buffer(
      Float32Array.from(
        { length: rate * NOISE_SECONDS },
        () => Math.random() * 2 - 1
      )
    );
    this.debris = this.buffer(
      createCrackle(rate, tuning.debrisSeconds, tuning.debrisPerSecond)
    );

    this.bus = new GainNode(context);
    this.output = new GainNode(context, { gain: tuning.volume });
    const shaper = new WaveShaperNode(context, {
      curve: Float32Array.from({ length: CURVE_POINTS }, (_, i) =>
        Math.tanh(tuning.drive * ((2 * i) / (CURVE_POINTS - 1) - 1))
      ),
      oversample: "2x",
    });
    const compressor = new DynamicsCompressorNode(context, {
      threshold: -18,
      ratio: 6,
      attack: 0.002,
      release: 0.2,
    });
    const reverb = new ConvolverNode(context, {
      buffer: this.createReverb(),
    });
    const send = new GainNode(context, { gain: tuning.reverbShare });
    this.bus.connect(shaper).connect(compressor).connect(this.output);
    this.sampleBus = new GainNode(context);
    this.sampleBus.connect(compressor);
    this.loadSamples(tuning.samples);
    compressor.connect(send).connect(reverb).connect(this.output);
    this.output.connect(context.destination);

    window.addEventListener("keydown", this.resume, true);
    window.addEventListener("pointerdown", this.resume, true);
  }

  /** A crash of two trucks. A larger impulse is louder and longer. A heavy hit adds glass. */
  hit(impulse: number, distance: number, muted: boolean): void {
    const { samples } = this.tuning;
    let tier: SampleTier = "light";
    if (impulse >= samples.mediumImpulse) tier = "medium";
    if (impulse >= samples.heavyImpulse) tier = "heavy";
    this.crash(impulse, distance, muted, tier);
  }

  /** A truck hits a wall or an obstacle. */
  wallHit(impulse: number, distance: number, muted: boolean): void {
    const { samples } = this.tuning;
    const tier = impulse >= samples.wallHeavyImpulse ? "wallHeavy" : "wall";
    this.crash(impulse, distance, muted, tier);
  }

  private crash(
    impulse: number,
    distance: number,
    muted: boolean,
    tier: SampleTier
  ): void {
    const { tuning } = this;
    if (!this.canPlay(muted)) return;
    // A hit far from the player is quieter. A small hit is much quieter than a large hit.
    const near = 1 - clampShare(distance / tuning.hearingMeters);
    let loudness =
      (0.15 + 0.85 * clampShare(impulse / tuning.hitImpulseForFull)) *
      (tuning.farLoudness + (1 - tuning.farLoudness) * near);
    const pitch = this.randomPitch();
    const files = this.samples[tier];
    if (files.length > 0) {
      const buffer = files[Math.floor(Math.random() * files.length)];
      this.sample(buffer, loudness * tuning.samples.volume, pitch);
      loudness *= tuning.samples.synthShare;
    }
    this.transient(loudness, 6000);
    this.boom(loudness, pitch, 1);
    this.metal(tuning.metalHz, loudness * 0.8, pitch, tuning.metalSeconds);
    this.crackle(loudness * 0.7, 2500, tuning.debrisSeconds * loudness);
    // The heavy samples already have glass.
    if (impulse >= tuning.glassImpulse && files.length === 0) {
      this.crackle(0.6, 6500, tuning.debrisSeconds, "highpass");
    }
  }

  /** The wheels hit the ground after a jump: a hard thud, the frame and the suspension. A higher fall is louder. */
  land(fallSpeed: number, muted: boolean): void {
    const { tuning } = this;
    const min = tuning.landingMinFallSpeed;
    if (fallSpeed < min || !this.canPlay(muted)) return;
    const share = clampShare(
      (fallSpeed - min) / (tuning.landingFullFallSpeed - min)
    );
    const loudness = 0.3 + 0.7 * share;
    const pitch = this.randomPitch() * 0.85;
    this.transient(loudness * 0.8, 3000);
    this.boom(loudness, pitch, 0.8);
    this.metal(
      tuning.landingMetalHz,
      loudness * 0.6,
      pitch,
      0.35 + 0.3 * share
    );
    // The tires hit the floor and the springs rattle.
    this.crackle(loudness * 0.4, 900, 0.25 + 0.2 * share);
  }

  dispose(): void {
    window.removeEventListener("keydown", this.resume, true);
    window.removeEventListener("pointerdown", this.resume, true);
    this.context.close().catch(console.error);
  }

  private canPlay(muted: boolean): boolean {
    this.output.gain.value = this.tuning.volume;
    return (
      !muted &&
      this.context.state === "running" &&
      this.voices < this.tuning.maxVoices
    );
  }

  private randomPitch(): number {
    const semitones = (Math.random() * 2 - 1) * this.tuning.pitchSemitones;
    return 2 ** (semitones / 12);
  }

  /** The first 10 ms: a click with all frequencies above `hz`. */
  private transient(loudness: number, hz: number): void {
    this.noiseLayer("highpass", hz, 0.012, loudness, 0.7);
    this.noiseLayer("lowpass", hz / 4, 0.03, loudness, 0.7);
  }

  /** A sine with a fast pitch fall, distorted by the bus. */
  private boom(loudness: number, pitch: number, length: number): void {
    const { context, tuning } = this;
    const now = context.currentTime;
    const end = now + tuning.boomSeconds * length;
    const oscillator = new OscillatorNode(context, {
      frequency: tuning.boomStartHz * pitch,
    });
    oscillator.frequency.exponentialRampToValueAtTime(
      tuning.boomEndHz * pitch,
      now + tuning.boomSeconds * 0.4
    );
    this.play(oscillator, loudness, now, end);
  }

  /** Noise through narrow filters at the resonances of the metal. */
  private metal(
    frequencies: readonly number[],
    loudness: number,
    pitch: number,
    seconds: number
  ): void {
    for (let i = 0; i < frequencies.length; i++) {
      // The high resonances stop sooner, as in real metal.
      const decay = seconds * (1 - (0.5 * i) / frequencies.length);
      this.noiseLayer(
        "bandpass",
        frequencies[i] * pitch,
        decay,
        loudness * 1.6,
        this.tuning.metalQ
      );
    }
  }

  private crackle(
    loudness: number,
    hz: number,
    seconds: number,
    type: BiquadFilterType = "bandpass"
  ): void {
    const { context } = this;
    const now = context.currentTime;
    const source = new AudioBufferSourceNode(context, {
      buffer: this.debris,
      playbackRate: 0.8 + Math.random() * 0.4,
    });
    const filter = new BiquadFilterNode(context, { type, frequency: hz, Q: 1 });
    source.connect(filter);
    this.play(source, loudness, now, now + seconds, filter, false);
  }

  private noiseLayer(
    type: BiquadFilterType,
    frequency: number,
    seconds: number,
    loudness: number,
    q: number
  ): void {
    const { context } = this;
    const now = context.currentTime;
    const source = new AudioBufferSourceNode(context, { buffer: this.noise });
    const filter = new BiquadFilterNode(context, { type, frequency, Q: q });
    source.connect(filter);
    const offset = Math.random() * (NOISE_SECONDS - seconds - 0.1);
    this.play(source, loudness, now, now + seconds, filter, true, offset);
  }

  /** A sharp attack and an exponential fall. */
  private play(
    source: AudioScheduledSourceNode,
    loudness: number,
    start: number,
    end: number,
    last: AudioNode = source,
    sharp = true,
    offset = 0
  ): void {
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.linearRampToValueAtTime(loudness, start + (sharp ? 0.002 : 0.01));
    gain.gain.exponentialRampToValueAtTime(0.001, end);
    last.connect(gain).connect(this.bus);
    this.voices += 1;
    source.onended = () => {
      this.voices -= 1;
      gain.disconnect();
    };
    if (source instanceof AudioBufferSourceNode) source.start(start, offset);
    else source.start(start);
    source.stop(end + 0.05);
  }

  private sample(buffer: AudioBuffer, loudness: number, pitch: number): void {
    const source = new AudioBufferSourceNode(this.context, {
      buffer,
      playbackRate: pitch,
    });
    const gain = new GainNode(this.context, { gain: loudness });
    source.connect(gain).connect(this.sampleBus);
    this.voices += 1;
    source.onended = () => {
      this.voices -= 1;
      gain.disconnect();
    };
    source.start();
  }

  private loadSamples(samples: ImpactSamples): void {
    for (const tier of TIERS) {
      Promise.all(samples[tier].map((url) => loadSample(this.context, url)))
        .then((buffers) => this.samples[tier].push(...buffers))
        .catch(console.error);
    }
  }

  /** The echo of a large hall: noise with a fast fall, darker at the end. */
  private createReverb(): AudioBuffer {
    const { context, tuning } = this;
    const length = Math.round(context.sampleRate * tuning.reverbSeconds);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = buffer.getChannelData(channel);
      let low = 0;
      for (let i = 0; i < length; i++) {
        const share = i / length;
        // A lowpass that closes over the time.
        low += (Math.random() * 2 - 1 - low) * (0.6 - 0.5 * share);
        samples[i] = low * (1 - share) ** 3;
      }
    }
    return buffer;
  }

  private buffer(samples: Float32Array<ArrayBuffer>): AudioBuffer {
    const buffer = this.context.createBuffer(
      1,
      samples.length,
      this.context.sampleRate
    );
    buffer.copyToChannel(samples, 0);
    return buffer;
  }

  private readonly resume = (): void => {
    if (this.context.state === "running") return;
    this.context.resume().catch(console.error);
  };
}
