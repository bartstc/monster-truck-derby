import { DT } from "@/sim/constants";
import { type TruckState } from "@/sim/types";

import {
  createEngineLoop,
  type EngineLoopTuning,
  LOOP_RPM,
} from "./engine-loop";

/** The part of `src/data/engine-sound.json` that can change while the sound plays. */
export interface EngineMixTuning {
  /** 0..1 */
  volume: number;
  /** The share of `volume` without throttle. */
  idleLoudness: number;
  noiseShare: number;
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
}

export interface EngineSoundTuning {
  /** The sound reads these values only at the start. */
  loop: EngineLoopTuning;
  mix: EngineMixTuning;
}

/** The sizes and speeds of the truck that the sound needs. A `TruckTuning` fits. */
interface EngineSoundTruck {
  body: { wheelRadius: number };
  boost: { topSpeed: number };
}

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
  private readonly context = new AudioContext();
  private readonly pulses: AudioBufferSourceNode;
  private readonly noise: AudioBufferSourceNode;
  private readonly noiseGain = new GainNode(this.context, { gain: 0 });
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

  constructor(
    private readonly truck: EngineSoundTruck,
    private readonly tuning: EngineSoundTuning
  ) {
    const { context } = this;
    const loop = createEngineLoop(context.sampleRate, tuning.loop, Math.random);
    this.pulses = createSource(context, loop.pulses);
    this.noise = createSource(context, loop.noise);

    this.pulses.connect(this.drive);
    this.noise.connect(this.noiseGain).connect(this.drive);
    this.drive
      .connect(
        new WaveShaperNode(context, { curve: createCurve(), oversample: "2x" })
      )
      .connect(this.body)
      .connect(this.growl)
      .connect(this.lowpass)
      .connect(this.output)
      .connect(context.destination);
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
    this.glide(this.pulses.playbackRate, rate, mix.rpmSmoothingSeconds);
    this.glide(this.noise.playbackRate, rate, mix.rpmSmoothingSeconds);
    this.glide(this.noiseGain.gain, mix.noiseShare);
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
    this.context.close().catch(console.error);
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
