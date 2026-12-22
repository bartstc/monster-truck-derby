import { DT } from "@/sim/constants";
import { type TruckState } from "@/sim/types";

import {
  ENGINE_PROCESSOR,
  type EngineMessage,
  type EngineParams,
} from "./engine-core";
// AIDEV-NOTE: The Vite query gives a URL string. The import plugin cannot read the query.
// eslint-disable-next-line import-x/default
import workletUrl from "./engine-worklet.ts?worker&url";

/** The part of `src/data/engine-sound.json` that can change while the sound plays. */
export interface EngineMixTuning {
  /** The gain of the synthesizer. The truck sound lab put "Big block" at -17 LUFS (0.587), and the dev chose -1 dB. */
  volume: number;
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
  smoothingSeconds: number;
}

export interface EngineSoundTuning {
  mix: EngineMixTuning;
  /** The character of the V8. The sound reads it only at the start. */
  params: EngineParams;
}

/** The sizes and speeds of the truck that the sound needs. A `TruckTuning` fits. */
interface EngineSoundTruck {
  body: { wheelRadius: number };
  boost: { topSpeed: number };
}

const REAR_LEFT = 2;
const REAR_RIGHT = 3;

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

/**
 * The engine of the player: the synthetic V8 "Big block" of the truck sound lab (D069). It runs in an `AudioWorklet`.
 * AIDEV-NOTE: The game gives only the rpm and the load. The worklet makes the burble, the lope and the crackle.
 */
export class EngineSound {
  /** The truck sounds and the crashes use this context too. */
  readonly context = new AudioContext();
  /** The rpm of the last `update`, 0..1 of the redline. */
  rpmShare = 0;
  // Starts silent, so the first `update` fades the sound in.
  private readonly output = new GainNode(this.context, { gain: 0 });
  private node: AudioWorkletNode | null = null;
  /** One message object for each frame. `postMessage` copies it. */
  private readonly message: EngineMessage = { rpm: 0, load: 0 };
  /** The gain of the current duck (1 is no duck), and the context time when it ends. */
  private duckGain = 1;
  private duckUntil = 0;

  constructor(
    private readonly truck: EngineSoundTruck,
    private readonly tuning: EngineSoundTuning
  ) {
    const { context } = this;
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
      .connect(context.destination);
    this.loadWorklet().catch(console.error);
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
    const { mix } = this.tuning;
    const speed = rearWheelSpeed(prev, curr, this.truck.body.wheelRadius);
    // The sim stops the engine while the truck brakes.
    const load = curr.brakeLights ? 0 : Math.abs(throttle);
    const rpm =
      engineRpm(speed, this.truck.boost.topSpeed, mix) + mix.throttleRpm * load;
    this.rpmShare = Math.min(1, rpm / mix.redlineRpm);
    this.message.rpm = rpm;
    this.message.load = load;
    this.node?.port.postMessage(this.message);
    const now = this.context.currentTime;
    const duck = now < this.duckUntil ? this.duckGain : 1;
    this.output.gain.setTargetAtTime(
      muted ? 0 : mix.volume * duck,
      now,
      mix.smoothingSeconds
    );
  }

  /** Makes the engine `db` quieter for `seconds`, so a loud event (a power strike) is clear. */
  // AIDEV-NOTE: `update` sets the gain in each frame, so the duck is a factor there and not an automation.
  duck(db: number, seconds: number): void {
    this.duckGain = 10 ** (-Math.abs(db) / 20);
    this.duckUntil = this.context.currentTime + seconds;
  }

  dispose(): void {
    window.removeEventListener("keydown", this.resume, true);
    window.removeEventListener("pointerdown", this.resume, true);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.context.close().catch(console.error);
  }

  private async loadWorklet(): Promise<void> {
    await this.context.audioWorklet.addModule(workletUrl);
    if (this.context.state === "closed") return;
    this.node = new AudioWorkletNode(this.context, ENGINE_PROCESSOR, {
      numberOfInputs: 0,
      outputChannelCount: [2],
    });
    const params: EngineMessage = { params: this.tuning.params };
    this.node.port.postMessage(params);
    this.node.connect(this.output);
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
