import { type TruckState } from "@/sim/types";

import { loadSample } from "./load-sample";

export interface DriveSoundTuning {
  squeal: {
    volume: number;
    /** A sideways speed of this size (m/s) is a full slide. */
    slipSpeed: number;
    /** Below this speed (m/s) the tires are silent. */
    minSpeed: number;
    /** A braking truck at this speed (m/s) or faster gives the full brake squeal. */
    brakeSpeed: number;
    brakeShare: number;
    handbrakeShare: number;
    baseHz: number;
    speedHz: number;
    speedForMaxHz: number;
    /** The share of the tone in the squeal. The rest is noise. */
    toneShare: number;
    noiseHz: number;
    /** The stick-slip wobble of the tone. */
    /** The band that the tones pass. A low value gives a growl and no whistle. */
    toneBandHz: number;
    /** The second tone is this many times the first. A value near 1 gives a beat, like rubber that grips and slips. */
    toneRatio: number;
    /** How much tone stays when the wheels slide with no sideways speed (handbrake, hard brake). The sound is then a scrub. */
    lockedToneShare: number;
    /** The noise band of a locked wheel that slides forward. It is lower than `noiseHz`. */
    lockedNoiseHz: number;
    /** The rubber chatter: how deep (0..1) and how fast the volume of the noise changes. Two waves make it uneven. */
    chatterDepth: number;
    chatterHz: number;
    /** The low rumble of the tire on the ground. */
    rumbleShare: number;
    rumbleHz: number;
    wobbleHz: number;
    wobbleDepthHz: number;
    smoothingSeconds: number;
  };
  nitro: {
    /** The body of the flame: a band of noise. */
    flameVolume: number;
    flameHz: number;
    /** The flame is brighter by this factor after one second of boost. */
    flameRise: number;
    /** The flame flutters like a burner: the depth (0..1) and the speed of the volume change. */
    flutterDepth: number;
    flutterHz: number;
    /** The roughness of the flame. A higher value distorts more. */
    flameDrive: number;
    /** Fire crackle: the loudness, and the chance of a pop in each frame. */
    crackleVolume: number;
    crackleChance: number;
    /** The hiss of the gas above the flame. */
    sizzleVolume: number;
    sizzleHz: number;
    /** The low roar of the burner. */
    roarVolume: number;
    roarHz: number;
    /** The ignition: a low thump and a burst of flame. The burst is this many times louder than the steady flame. */
    thumpVolume: number;
    thumpHz: number;
    kick: number;
    smoothingSeconds: number;
    /** The flame falls with this time constant after the boost. A larger value gives a longer tail. */
    releaseSeconds: number;
    /** The fire pops for this time after the boost. */
    tailSeconds: number;
  };
  /** Recorded loops and one shot. A file that fails to load is skipped, and the synthesizer plays alone. */
  samples: {
    /** A sideways drift. */
    driftUrl: string;
    /** A locked or braking wheel that slides forward. */
    brakeUrl: string;
    /** The steady flame of the nitro. */
    flameUrl: string;
    /** The burst at the start of a boost. */
    igniteUrl: string;
    driftVolume: number;
    brakeVolume: number;
    flameVolume: number;
    igniteVolume: number;
    /** The share of the synthesizer that stays when the samples play. */
    synthShare: number;
  };
}

const NOISE_SECONDS = 2;
const WHEEL_COUNT = 4;

/** The speed of the truck along its own side axis, in m/s. The quaternion turns (1, 0, 0) to the side axis in world space. */
export const sidewaysSpeed = (truck: Readonly<TruckState>): number => {
  const { vel, rot } = truck;
  const sideX = 1 - 2 * (rot.y * rot.y + rot.z * rot.z);
  const sideY = 2 * (rot.x * rot.y + rot.w * rot.z);
  const sideZ = 2 * (rot.x * rot.z - rot.w * rot.y);
  return Math.abs(vel.x * sideX + vel.y * sideY + vel.z * sideZ);
};

/** 0 is a grip, 1 is a full slide or a locked brake. The slide is sideways speed, from the speed and the rotation. */
export const tireSlip = (
  truck: Readonly<TruckState>,
  handbrake: boolean,
  tuning: DriveSoundTuning["squeal"]
): number => {
  const { vel } = truck;
  const planar = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
  if (planar < tuning.minSpeed) return 0;
  let slip = Math.min(1, sidewaysSpeed(truck) / tuning.slipSpeed);
  if (truck.brakeLights) {
    slip = Math.max(
      slip,
      tuning.brakeShare * Math.min(1, planar / tuning.brakeSpeed)
    );
  }
  if (handbrake) slip = Math.max(slip, tuning.handbrakeShare);
  let contacts = 0;
  for (const wheel of truck.wheels) if (wheel.contact) contacts++;
  return (slip * contacts) / WHEEL_COUNT;
};

const createNoise = (context: AudioContext): AudioBuffer => {
  const buffer = context.createBuffer(
    1,
    context.sampleRate * NOISE_SECONDS,
    context.sampleRate
  );
  const samples = buffer.getChannelData(0);
  // AIDEV-NOTE: Audio only. It does not need the generator of the sim.
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
};

/**
 * The tire squeal and the nitro. They use the context of the engine sound, because a browser allows only a few contexts.
 * The squeal is a rough tone with a wobble, and a band of noise. The nitro is a burner: a thump, a fluttering flame, a hiss and a low roar.
 */
export class DriveSound {
  private readonly squealGain: GainNode;
  private readonly toneMix: GainNode;
  private readonly noiseMix: GainNode;
  private readonly noiseBand: BiquadFilterNode;
  private readonly tones: OscillatorNode[];
  private readonly wobble: OscillatorNode;
  private readonly flameFilter: BiquadFilterNode;
  private readonly flameGain: GainNode;
  private readonly sizzleGain: GainNode;
  private readonly crackleGain: GainNode;
  private boostStart = 0;
  private boostEnd = -10;
  private readonly roarGain: GainNode;
  private readonly output: GainNode;
  private readonly sources: AudioScheduledSourceNode[] = [];
  private wasBoosting = false;
  private readonly driftGain: GainNode;
  private readonly brakeGain: GainNode;
  private readonly flameLoopGain: GainNode;
  private readonly sampleOut: GainNode;
  private igniteBuffer: AudioBuffer | undefined;
  private loaded = 0;

  constructor(
    private readonly context: AudioContext,
    private readonly tuning: DriveSoundTuning
  ) {
    const noise = createNoise(context);
    const noiseSource = (): AudioBufferSourceNode => {
      const source = new AudioBufferSourceNode(context, {
        buffer: noise,
        loop: true,
      });
      this.sources.push(source);
      return source;
    };
    const output = new GainNode(context, { gain: 1 });
    output.connect(context.destination);

    this.squealGain = new GainNode(context, { gain: 0 });
    this.squealGain.connect(output);
    this.toneMix = new GainNode(context, { gain: tuning.squeal.toneShare });
    this.toneMix
      .connect(
        new BiquadFilterNode(context, {
          type: "bandpass",
          frequency: tuning.squeal.toneBandHz,
          Q: 2,
        })
      )
      .connect(this.squealGain);
    this.tones = [
      new OscillatorNode(context, { type: "sine" }),
      new OscillatorNode(context, { type: "sine" }),
    ];
    this.wobble = new OscillatorNode(context, {
      type: "sine",
      frequency: tuning.squeal.wobbleHz,
    });
    const wobbleDepth = new GainNode(context, {
      gain: tuning.squeal.wobbleDepthHz,
    });
    this.wobble.connect(wobbleDepth);
    for (const tone of this.tones) {
      tone.connect(this.toneMix);
      wobbleDepth.connect(tone.frequency);
      this.sources.push(tone);
    }
    this.sources.push(this.wobble);
    this.noiseBand = new BiquadFilterNode(context, {
      type: "bandpass",
      frequency: tuning.squeal.noiseHz,
      Q: 0.5,
    });
    this.noiseMix = new GainNode(context, {
      gain: 1 - tuning.squeal.toneShare,
    });
    // The chatter of the rubber: the noise changes its volume fast and not evenly.
    const { chatterDepth, chatterHz } = tuning.squeal;
    const chatter = new GainNode(context, { gain: 1 - chatterDepth / 2 });
    for (const speed of [1, 1.67]) {
      const wave = new OscillatorNode(context, {
        type: "triangle",
        frequency: chatterHz * speed,
      });
      wave
        .connect(new GainNode(context, { gain: chatterDepth / 4 }))
        .connect(chatter.gain);
      this.sources.push(wave);
    }
    noiseSource()
      .connect(this.noiseBand)
      .connect(this.noiseMix)
      .connect(chatter)
      .connect(this.squealGain);
    noiseSource()
      .connect(
        new BiquadFilterNode(context, {
          type: "lowpass",
          frequency: tuning.squeal.rumbleHz,
        })
      )
      .connect(new GainNode(context, { gain: tuning.squeal.rumbleShare }))
      .connect(this.squealGain);

    // The flame: a band of noise whose volume flutters like a burner. Two slow waves of different speed make it uneven.
    this.flameFilter = new BiquadFilterNode(context, {
      type: "bandpass",
      frequency: tuning.nitro.flameHz,
      Q: 0.8,
    });
    this.flameGain = new GainNode(context, { gain: 0 });
    const flutter = new GainNode(context, {
      gain: 1 - tuning.nitro.flutterDepth / 2,
    });
    for (const speed of [1, 1.73]) {
      const wave = new OscillatorNode(context, {
        type: "triangle",
        frequency: tuning.nitro.flutterHz * speed,
      });
      wave
        .connect(new GainNode(context, { gain: tuning.nitro.flutterDepth / 4 }))
        .connect(flutter.gain);
      this.sources.push(wave);
    }
    noiseSource()
      .connect(this.flameFilter)
      .connect(this.flameGain)
      .connect(
        new WaveShaperNode(context, {
          curve: Float32Array.from({ length: 1025 }, (_, i) =>
            Math.tanh(tuning.nitro.flameDrive * ((2 * i) / 1024 - 1))
          ),
          oversample: "2x",
        })
      )
      .connect(flutter)
      .connect(output);
    this.crackleGain = new GainNode(context, { gain: 0 });
    noiseSource()
      .connect(
        new BiquadFilterNode(context, { type: "highpass", frequency: 1800 })
      )
      .connect(this.crackleGain)
      .connect(output);
    this.sizzleGain = new GainNode(context, { gain: 0 });
    noiseSource()
      .connect(
        new BiquadFilterNode(context, {
          type: "highpass",
          frequency: tuning.nitro.sizzleHz,
        })
      )
      .connect(this.sizzleGain)
      .connect(output);
    this.roarGain = new GainNode(context, { gain: 0 });
    noiseSource()
      .connect(
        new BiquadFilterNode(context, {
          type: "lowpass",
          frequency: tuning.nitro.roarHz,
          Q: 2,
        })
      )
      .connect(this.roarGain)
      .connect(output);
    this.output = output;

    this.sampleOut = new GainNode(context);
    this.sampleOut.connect(context.destination);
    this.driftGain = new GainNode(context, { gain: 0 });
    this.brakeGain = new GainNode(context, { gain: 0 });
    this.flameLoopGain = new GainNode(context, { gain: 0 });
    const { samples } = tuning;
    for (const [url, gain] of [
      [samples.driftUrl, this.driftGain],
      [samples.brakeUrl, this.brakeGain],
      [samples.flameUrl, this.flameLoopGain],
    ] as const) {
      gain.connect(this.sampleOut);
      this.loadLoop(url, gain);
    }
    loadSample(context, samples.igniteUrl)
      .then((buffer) => {
        this.igniteBuffer = buffer;
      })
      .catch(console.error);

    for (const source of this.sources) {
      if (source instanceof AudioBufferSourceNode) {
        source.start(0, Math.random() * NOISE_SECONDS);
      } else {
        source.start();
      }
    }
  }

  /** Call it one time for each frame. */
  update(
    truck: Readonly<TruckState>,
    handbrake: boolean,
    muted: boolean
  ): void {
    if (this.context.state !== "running") return;
    const { squeal, nitro } = this.tuning;
    const now = this.context.currentTime;
    const planar = Math.sqrt(
      truck.vel.x * truck.vel.x + truck.vel.z * truck.vel.z
    );
    const alive = !muted && truck.hp > 0;

    const slip = alive ? tireSlip(truck, handbrake, squeal) : 0;
    const hz =
      squeal.baseHz +
      squeal.speedHz * Math.min(1, planar / squeal.speedForMaxHz);
    this.tones[0].frequency.setTargetAtTime(hz, now, 0.05);
    this.tones[1].frequency.setTargetAtTime(
      hz * this.tuning.squeal.toneRatio,
      now,
      0.05
    );
    // A sideways slide sings. A wheel that slides forward (handbrake, brake) only scrubs, with a lower noise.
    const sideways =
      slip > 0
        ? Math.min(
            1,
            Math.min(1, sidewaysSpeed(truck) / squeal.slipSpeed) / slip
          )
        : 0;
    const tonal =
      squeal.lockedToneShare + (1 - squeal.lockedToneShare) * sideways;
    this.toneMix.gain.setTargetAtTime(squeal.toneShare * tonal, now, 0.05);
    this.noiseMix.gain.setTargetAtTime(1 - squeal.toneShare * tonal, now, 0.05);
    this.noiseBand.frequency.setTargetAtTime(
      squeal.lockedNoiseHz + (squeal.noiseHz - squeal.lockedNoiseHz) * sideways,
      now,
      0.05
    );
    const slide = slip * Math.sqrt(slip);
    this.squealGain.gain.setTargetAtTime(
      squeal.volume * slide,
      now,
      squeal.smoothingSeconds
    );
    const { samples } = this.tuning;
    // AIDEV-NOTE: The synthesizer is quieter only when all three loops play. Else a missing loop leaves a gap.
    this.output.gain.setTargetAtTime(
      this.loaded === 3 ? samples.synthShare : 1,
      now,
      0.1
    );
    this.driftGain.gain.setTargetAtTime(
      samples.driftVolume * slide * sideways,
      now,
      squeal.smoothingSeconds
    );
    this.brakeGain.gain.setTargetAtTime(
      samples.brakeVolume * slide * (1 - sideways),
      now,
      squeal.smoothingSeconds
    );

    const boosting = alive && truck.boostActive;
    const release = nitro.releaseSeconds;
    if (boosting && !this.wasBoosting) {
      this.boostStart = now;
      this.ignite(now);
    } else if (boosting && now - this.boostStart > 0.4) {
      // The flame gets brighter while the boost lasts.
      this.flameFilter.frequency.setTargetAtTime(
        nitro.flameHz * nitro.flameRise,
        now,
        1
      );
    } else if (!boosting) {
      this.flameFilter.frequency.setTargetAtTime(
        nitro.flameHz * 0.5,
        now,
        release
      );
    }
    if (this.wasBoosting && !boosting) this.boostEnd = now;
    // The fire still pops for a short time after the boost, with fewer pops.
    const tail = !boosting && now - this.boostEnd < nitro.tailSeconds ? 0.5 : 0;
    const chance = boosting ? nitro.crackleChance : tail * nitro.crackleChance;
    if (Math.random() < chance) {
      // A pop of the fire: a short burst of high noise.
      const { gain } = this.crackleGain;
      gain.setValueAtTime(
        nitro.crackleVolume * (0.3 + 0.7 * Math.random()),
        now
      );
      gain.setTargetAtTime(0, now + 0.003, 0.012);
    }
    if (!boosting) {
      // The flame and the roar fall slowly, so the sound has a tail.
      this.flameGain.gain.setTargetAtTime(0, now, release);
      this.sizzleGain.gain.setTargetAtTime(0, now, release * 0.5);
    }
    this.wasBoosting = boosting;
    this.flameLoopGain.gain.setTargetAtTime(
      boosting ? samples.flameVolume : 0,
      now,
      boosting ? nitro.smoothingSeconds : release
    );
    this.roarGain.gain.setTargetAtTime(
      boosting ? nitro.roarVolume : 0,
      now,
      boosting ? nitro.smoothingSeconds : release * 1.3
    );
  }

  /** The ignition of a burner: a low thump, and a burst of flame that falls to the steady flame. */
  private ignite(now: number): void {
    const { nitro } = this.tuning;
    for (const [gain, volume] of [
      [this.flameGain.gain, nitro.flameVolume],
      [this.sizzleGain.gain, nitro.sizzleVolume],
    ] as const) {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(0, now);
      gain.linearRampToValueAtTime(volume * nitro.kick, now + 0.03);
      gain.setTargetAtTime(volume, now + 0.03, 0.25);
    }
    // The flame opens from a low roar to its band, like a burner that catches.
    const { frequency } = this.flameFilter;
    frequency.cancelScheduledValues(now);
    frequency.setValueAtTime(160, now);
    frequency.exponentialRampToValueAtTime(nitro.flameHz, now + 0.35);
    // One thump for each start: a sine that falls in pitch.
    const thump = new OscillatorNode(this.context, {
      type: "sine",
      frequency: nitro.thumpHz * 2,
    });
    thump.frequency.exponentialRampToValueAtTime(
      nitro.thumpHz * 0.5,
      now + 0.3
    );
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.linearRampToValueAtTime(nitro.thumpVolume, now + 0.01);
    gain.gain.setTargetAtTime(0, now + 0.01, 0.08);
    thump.connect(gain).connect(this.output);
    thump.start(now);
    thump.stop(now + 0.6);
    if (this.igniteBuffer) {
      const burst = new AudioBufferSourceNode(this.context, {
        buffer: this.igniteBuffer,
      });
      const burstGain = new GainNode(this.context, {
        gain: this.tuning.samples.igniteVolume,
      });
      burst.connect(burstGain).connect(this.sampleOut);
      burst.onended = () => burstGain.disconnect();
      burst.start(now);
    }
  }

  /** The loop starts at a random point, so two trucks do not sound the same. */
  private loadLoop(url: string, gain: GainNode): void {
    loadSample(this.context, url)
      .then((buffer) => {
        const source = new AudioBufferSourceNode(this.context, {
          buffer,
          loop: true,
        });
        source.connect(gain);
        source.start(0, Math.random() * buffer.duration);
        this.sources.push(source);
        this.loaded += 1;
      })
      .catch(console.error);
  }

  dispose(): void {
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {
        // The context was already closed.
      }
    }
  }
}
