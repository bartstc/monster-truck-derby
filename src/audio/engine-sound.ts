import { DT } from "@/sim/constants";
import { type TruckState } from "@/sim/types";

import {
  createEngineLoop,
  type EngineLoopTuning,
  LOOP_RPM,
} from "./engine-loop";
import { RecordedLoops, type RecordedLoopsTuning } from "./recorded-loops";

/** The part of `src/data/engine-sound.json` that can change while the sound plays. */
export interface EngineMixTuning {
  /** 0..1 */
  volume: number;
  /** The share of `volume` without throttle. */
  idleLoudness: number;
  noiseShare: number;
  /** The noise of the gas stays near this frequency, so it hisses and does not flap. */
  noiseHz: number;
  /** A sine one octave below the firing frequency gives the weight. */
  subShare: number;
  /** The whine of the blower above the engine. It follows the rpm. */
  whineShare: number;
  /** The whine frequency is the rpm / 60 × this value. */
  whineRatio: number;
  idleRpm: number;
  redlineRpm: number;
  /** The throttle adds this to the rpm at once, so the engine roars before the truck moves. */
  throttleRpm: number;
  /** A gear change occurs after each such share of the speed range. */
  gearShare: number;
  /** The share of the rpm above idle that a gear change removes. */
  gearDropShare: number;
  /** The rpm is normal again after this share of the speed range. */
  gearRecoverShare: number;
  /** The distortion without throttle, and with full throttle. */
  idleDrive: number;
  throttleDrive: number;
  /** The lowpass without throttle, and with full throttle. */
  idleCutoffHz: number;
  throttleCutoffHz: number;
  /** Two resonances of the exhaust. They do not move with the rpm. */
  bodyHz: number;
  bodyDb: number;
  growlHz: number;
  growlDb: number;
  rpmSmoothingSeconds: number;
  smoothingSeconds: number;
  /** The slow swell of a big camshaft at idle: the depth of the pulse volume change, 0..1. It fades out with the throttle. */
  lopeDepth: number;
  /** The swell frequency is the rpm / 60 × this value. */
  lopeRatio: number;
  /** The loudness of the pops after a lift of the throttle, 0..1. */
  crackleShare: number;
  /** The loudness of the low rumble of the drivetrain at top speed. */
  rumbleShare: number;
  /** The rev limiter cuts the sound this deep (0..1) and this often, at top speed with full throttle. */
  limiterDepth: number;
  limiterHz: number;
}

export interface EngineSoundTuning {
  /** The sound reads these values only at the start. */
  loop: EngineLoopTuning;
  mix: EngineMixTuning;
  /** Recorded loops of a real engine. With no files, only the synthesizer plays. */
  recorded: RecordedLoopsTuning;
}

/** The sizes and speeds of the truck that the sound needs. A `TruckTuning` fits. */
interface EngineSoundTruck {
  body: { wheelRadius: number };
  boost: { topSpeed: number };
}

/** The pops after a lift of the throttle: how many, and how long between two of them. */
const POP_COUNT = 5;
const POP_GAP_SECONDS = 0.05;
/** The engine is at the limiter above this share of the top speed. */
const LIMITER_SHARE = 0.97;
const REAR_LEFT = 2;
const REAR_RIGHT = 3;
/** The steepness of the distortion curve. */
const CURVE_STEEPNESS = 3;
const CURVE_POINTS = 1025;

/** The rpm is not real. It follows the speed, with a short decrease after each gear change. */
export const engineRpm = (
  wheelSpeed: number,
  maxSpeed: number,
  tuning: EngineMixTuning
): number => {
  const share = Math.min(1, Math.abs(wheelSpeed) / maxSpeed);
  const gear = Math.floor(share / tuning.gearShare);
  const sinceChange = share - gear * tuning.gearShare;
  const drop =
    gear === 0
      ? 0
      : tuning.gearDropShare *
        Math.max(0, 1 - sinceChange / tuning.gearRecoverShare);
  const range = tuning.redlineRpm - tuning.idleRpm;
  return tuning.idleRpm + range * share * (1 - drop);
};

/** The mean speed of the rear wheels between two ticks, in m/s. */
export const rearWheelSpeed = (
  prev: Readonly<TruckState>,
  curr: Readonly<TruckState>,
  wheelRadius: number
): number => {
  const left = curr.wheels[REAR_LEFT].spinRad - prev.wheels[REAR_LEFT].spinRad;
  const right =
    curr.wheels[REAR_RIGHT].spinRad - prev.wheels[REAR_RIGHT].spinRad;
  return (((left + right) / 2) * wheelRadius) / DT;
};

const mixed = (idle: number, full: number, load: number): number =>
  idle + (full - idle) * load;

const createSource = (
  context: AudioContext,
  samples: Float32Array<ArrayBuffer>
): AudioBufferSourceNode => {
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);
  buffer.copyToChannel(samples, 0);
  return new AudioBufferSourceNode(context, { buffer, loop: true });
};

const createCurve = (): Float32Array<ArrayBuffer> =>
  Float32Array.from({ length: CURVE_POINTS }, (_, i) =>
    Math.tanh(CURVE_STEEPNESS * ((2 * i) / (CURVE_POINTS - 1) - 1))
  );

/**
 * A synthetic V8: exhaust pulses and noise → distortion → exhaust resonances → lowpass.
 * AIDEV-NOTE: The resonances come after the pitch change. If they moved with the rpm, the sound would be a toy.
 */
export class EngineSound {
  /** The tire and nitro sounds use this context too. */
  readonly context = new AudioContext();
  private readonly pulses: AudioBufferSourceNode;
  private readonly noise: AudioBufferSourceNode;
  private readonly noiseGain = new GainNode(this.context, { gain: 0 });
  private readonly noiseBand = new BiquadFilterNode(this.context, {
    type: "bandpass",
    Q: 0.8,
  });
  private readonly sub = new OscillatorNode(this.context, { type: "sine" });
  private readonly subGain = new GainNode(this.context, { gain: 0 });
  private readonly whine = new OscillatorNode(this.context, {
    type: "sawtooth",
  });
  private readonly whineGain = new GainNode(this.context, { gain: 0 });
  private readonly drive = new GainNode(this.context, { gain: 0 });
  private readonly body = new BiquadFilterNode(this.context, {
    type: "peaking",
  });
  private readonly growl = new BiquadFilterNode(this.context, {
    type: "peaking",
  });
  private readonly lowpass = new BiquadFilterNode(this.context, {
    type: "lowpass",
  });
  // Starts silent, so the first `update` fades the sound in.
  private readonly output = new GainNode(this.context, { gain: 0 });
  private readonly recorded: RecordedLoops;
  private readonly pulseGain = new GainNode(this.context, { gain: 1 });
  private readonly lope = new OscillatorNode(this.context, { type: "sine" });
  private readonly lopeDepth = new GainNode(this.context, { gain: 0 });
  private readonly rumble: AudioBufferSourceNode;
  private readonly rumbleGain = new GainNode(this.context, { gain: 0 });
  private readonly crackle: AudioBufferSourceNode;
  private readonly crackleGain = new GainNode(this.context, { gain: 0 });
  private readonly limiter = new GainNode(this.context, { gain: 1 });
  private readonly limiterLfo = new OscillatorNode(this.context, {
    type: "square",
  });
  private readonly limiterDepth = new GainNode(this.context, { gain: 0 });
  private lastLoad = 0;

  constructor(
    private readonly truck: EngineSoundTruck,
    private readonly tuning: EngineSoundTuning
  ) {
    const { context } = this;
    const loop = createEngineLoop(context.sampleRate, tuning.loop, Math.random);
    this.pulses = createSource(context, loop.pulses);
    this.noise = createSource(context, loop.noise);

    this.rumble = createSource(context, loop.noise);
    this.crackle = createSource(context, loop.noise);
    this.pulses.connect(this.pulseGain).connect(this.drive);
    // The lope changes the volume of the pulses slowly, and only at low throttle.
    this.lope.connect(this.lopeDepth).connect(this.pulseGain.gain);
    this.rumble
      .connect(
        new BiquadFilterNode(context, { type: "lowpass", frequency: 110 })
      )
      .connect(this.rumbleGain)
      .connect(this.output);
    // The pops are clean noise bursts. They do not go through the distortion.
    this.crackle
      .connect(
        new BiquadFilterNode(context, { type: "highpass", frequency: 900 })
      )
      .connect(this.crackleGain)
      .connect(this.output);
    this.limiterLfo.connect(this.limiterDepth).connect(this.limiter.gain);
    this.noise
      .connect(this.noiseBand)
      .connect(this.noiseGain)
      .connect(this.drive);
    this.sub.connect(this.subGain).connect(this.drive);
    this.drive
      .connect(
        new WaveShaperNode(context, { curve: createCurve(), oversample: "2x" })
      )
      .connect(this.body)
      .connect(this.growl)
      .connect(this.lowpass)
      .connect(this.output);
    // The whine is clean: it does not go through the distortion.
    this.whine.connect(this.whineGain).connect(this.output);
    // AIDEV-NOTE: The compressor makes the sound dense and loud, as a big engine.
    this.output
      .connect(this.limiter)
      .connect(
        new DynamicsCompressorNode(context, {
          threshold: -20,
          ratio: 4,
          attack: 0.005,
          release: 0.1,
        })
      )
      .connect(context.destination);
    // The recorded loops go around the distortion, because a recording has its own character.
    this.recorded = new RecordedLoops(context, tuning.recorded, this.output);
    this.sub.start();
    this.whine.start();
    this.lope.start();
    this.limiterLfo.start();
    this.rumble.start();
    this.crackle.start();
    this.pulses.start();
    this.noise.start();
    // AIDEV-NOTE: The click in the menu usually permits the sound. If the browser blocked it, the next input starts it.
    window.addEventListener("keydown", this.resume, true);
    window.addEventListener("pointerdown", this.resume, true);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  /** Call it one time for each frame. */
  update(
    prev: Readonly<TruckState>,
    curr: Readonly<TruckState>,
    throttle: number,
    muted: boolean
  ): void {
    if (this.context.state !== "running") return;
    const { truck } = this;
    const { mix } = this.tuning;
    const speed = rearWheelSpeed(prev, curr, truck.body.wheelRadius);
    // The sim stops the engine while the truck brakes.
    const load = curr.brakeLights ? 0 : Math.abs(throttle);
    const rpm =
      engineRpm(speed, truck.boost.topSpeed, mix) + mix.throttleRpm * load;

    const rate = rpm / LOOP_RPM;
    const { recorded } = this.tuning;
    this.recorded.update(
      rpm,
      mixed(mix.idleLoudness, 1, load),
      mix.rpmSmoothingSeconds
    );
    const synthShare = this.recorded.active ? recorded.synthShare : 1;
    // The swell goes around the base volume, so the mean volume stays the same.
    const lope = mix.lopeDepth * (1 - load);
    this.glide(this.pulseGain.gain, synthShare * (1 - lope));
    this.glide(this.lopeDepth.gain, synthShare * lope);
    this.glide(this.lope.frequency, (rpm / 60) * mix.lopeRatio);
    const speedShare = Math.min(1, Math.abs(speed) / truck.boost.topSpeed);
    this.glide(this.rumbleGain.gain, mix.rumbleShare * speedShare * speedShare);
    this.crackleOnLift(load, speedShare, mix.crackleShare);
    // The rev limiter: a fast square cut of the volume at the top speed with the throttle open.
    const cut =
      speedShare >= LIMITER_SHARE && load > 0.5 ? mix.limiterDepth : 0;
    this.glide(this.limiter.gain, 1 - cut / 2, 0.01);
    this.glide(this.limiterDepth.gain, cut / 2, 0.01);
    this.limiterLfo.frequency.value = mix.limiterHz;
    this.glide(this.pulses.playbackRate, rate, mix.rpmSmoothingSeconds);
    this.glide(this.noise.playbackRate, rate, mix.rpmSmoothingSeconds);
    this.glide(this.noiseGain.gain, mix.noiseShare);
    this.glide(this.noiseBand.frequency, mix.noiseHz);
    // A V8 fires 4 times in each turn of the crankshaft. The sub is one octave lower.
    const firingHz = (rpm / 60) * 4;
    this.glide(this.sub.frequency, firingHz / 2, mix.rpmSmoothingSeconds);
    this.glide(this.subGain.gain, mix.subShare);
    this.glide(
      this.whine.frequency,
      (rpm / 60) * mix.whineRatio,
      mix.rpmSmoothingSeconds
    );
    this.glide(this.whineGain.gain, mix.whineShare * (0.3 + 0.7 * load));
    this.glide(this.drive.gain, mixed(mix.idleDrive, mix.throttleDrive, load));
    this.glide(this.body.frequency, mix.bodyHz);
    this.glide(this.body.gain, mix.bodyDb);
    this.glide(this.growl.frequency, mix.growlHz);
    this.glide(this.growl.gain, mix.growlDb);
    this.glide(
      this.lowpass.frequency,
      mixed(mix.idleCutoffHz, mix.throttleCutoffHz, load)
    );
    this.glide(
      this.output.gain,
      muted ? 0 : mix.volume * mixed(mix.idleLoudness, 1, load)
    );
  }

  dispose(): void {
    window.removeEventListener("keydown", this.resume, true);
    window.removeEventListener("pointerdown", this.resume, true);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.recorded.dispose();
    this.context.close().catch(console.error);
  }

  /** When the driver lifts the throttle at speed, a short series of pops follows, like an open exhaust. */
  private crackleOnLift(load: number, speedShare: number, share: number): void {
    const lifted = this.lastLoad > 0.5 && load < 0.2 && speedShare > 0.3;
    this.lastLoad = load;
    if (!lifted || share === 0) return;
    const { gain } = this.crackleGain;
    const now = this.context.currentTime;
    for (let i = 0; i < POP_COUNT; i++) {
      const at = now + (i + Math.random()) * POP_GAP_SECONDS;
      gain.setValueAtTime(0, at);
      gain.linearRampToValueAtTime(
        share * (0.4 + 0.6 * Math.random()),
        at + 0.004
      );
      gain.setTargetAtTime(0, at + 0.004, 0.02);
    }
  }

  private glide(
    param: AudioParam,
    value: number,
    seconds = this.tuning.mix.smoothingSeconds
  ): void {
    param.setTargetAtTime(value, this.context.currentTime, seconds);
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
