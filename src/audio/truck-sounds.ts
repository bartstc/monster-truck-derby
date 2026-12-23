import { type TruckState } from "@/sim/types";

import { loadSample } from "./load-sample";
import { sidewaysSpeed, tireSlip, type TireSlipTuning } from "./tire-slip";

/** One layer of a pad. `when`: `start` plays at the start, `hold` loops while the sound is on, `end` plays at the end. */
interface LayerTuning {
  name: string;
  when: string;
  levelDb: number;
  /** One file, or one file for each version of a one-shot. */
  urls: string[];
  attackSeconds?: number;
}

/** One pad of the truck sound lab, as the dev chose it. */
export interface PadTuning {
  pad: string;
  hold: boolean;
  /** The gain that puts the pad at the loudness target of the lab. */
  trim: number;
  pitchSemitones: number;
  driveDb: number;
  layers: LayerTuning[];
  /** Plays the file as it is: no drive, no lowpass, no pitch change. The volume is `trim × force`. */
  plain?: boolean;
}

export type TruckSoundName =
  "nitro" | "drift" | "brake" | "landing" | "backfire" | "explosion" | "scrape";

/** `src/data/truck-sounds.json`, with the nitro of the truck type from `src/data/truck-voices.json`. */
export interface TruckSoundsTuning {
  volume: number;
  slip: TireSlipTuning & {
    /** A drift or a brake sound starts at this slip, and stops below `stopShare`. */
    startShare: number;
    stopShare: number;
  };
  nitroForce: number;
  landing: { minFallSpeed: number; fullFallSpeed: number };
  backfire: {
    /** A lift from `highThrottle` to `lowThrottle` above `minRpmShare` can pop, with the `chance`. */
    highThrottle: number;
    lowThrottle: number;
    minRpmShare: number;
    cooldownSeconds: number;
    chance: number;
  };
  scrape: {
    /** A contact must continue this long before the scrape starts. */
    minContactSeconds: number;
    /** The scrape stops when no hit came in this time. */
    holdSeconds: number;
    fullImpulse: number;
  };
  explosion: { hearingMeters: number; farLoudness: number };
  sounds: Record<TruckSoundName, PadTuning>;
}

/** One sound that plays now. */
interface Voice {
  sum: GainNode;
  out: GainNode;
  lowpass: BiquadFilterNode;
  loops: { source: AudioBufferSourceNode; gain: GainNode }[];
  rate: number;
  trim: number;
  plain: boolean;
  stopped: boolean;
}

type HoldName = "nitro" | "drift" | "brake" | "scrape";
const HOLDS: readonly HoldName[] = ["nitro", "drift", "brake", "scrape"];

const dbGain = (db: number): number => 10 ** (db / 20);
const clampShare = (value: number): number => Math.min(1, Math.max(0, value));
const DRIVE_CURVE = Float32Array.from({ length: 2049 }, (_, i) =>
  Math.tanh((i / 1024 - 1) * 4)
);

/**
 * Nitro, drift, brakes, landing, backfire, truck destroyed and metal scrape: the pads of the truck sound lab that the
 * dev chose (D069). The layers are files. This class mixes them as the lab player does: drive, pitch, and for a hold
 * sound a force (0..1) that opens a lowpass, raises the pitch and the volume.
 * AIDEV-NOTE: A start or stop creates nodes. `update` creates nothing while the state of a sound does not change.
 */
export class TruckSounds {
  private readonly output: GainNode;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly voices = new Map<HoldName, Voice>();
  private readonly forces = new Map<HoldName, number>();
  private drifting = false;
  private braking = false;
  private liftArmed = false;
  private backfireAt = 0;
  private contactStart = -10;
  private contactLast = -10;
  private contactImpulse = 0;

  constructor(
    private readonly context: AudioContext,
    destination: AudioNode,
    private readonly tuning: TruckSoundsTuning
  ) {
    this.output = new GainNode(context, { gain: tuning.volume });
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
    for (const pad of Object.values(tuning.sounds)) {
      for (const layer of pad.layers) {
        for (const url of layer.urls) this.load(url);
      }
    }
  }

  /** Call it one time for each frame with the player truck. `rpmShare` comes from the engine sound. */
  update(
    truck: Readonly<TruckState>,
    throttle: number,
    handbrake: boolean,
    rpmShare: number,
    muted: boolean
  ): void {
    if (this.context.state !== "running") return;
    const { slip: tuning } = this.tuning;
    const alive = !muted && truck.hp > 0;
    const slip = alive ? tireSlip(truck, handbrake, tuning) : 0;
    // A sideways slide is a drift. A wheel that slides forward (handbrake, brake) is a brake.
    const sideways =
      slip > 0
        ? Math.min(
            1,
            Math.min(1, sidewaysSpeed(truck) / tuning.slipSpeed) / slip
          )
        : 0;
    const drift = slip * sideways;
    const brake = slip * (1 - sideways);
    this.drifting =
      drift >= (this.drifting ? tuning.stopShare : tuning.startShare);
    this.braking =
      brake >= (this.braking ? tuning.stopShare : tuning.startShare);
    this.forces.set("drift", drift);
    this.forces.set("brake", brake);
    this.forces.set("nitro", this.tuning.nitroForce);
    const now = this.context.currentTime;
    const { scrape } = this.tuning;
    const scraping =
      alive &&
      now - this.contactLast < scrape.holdSeconds &&
      this.contactLast - this.contactStart >= scrape.minContactSeconds;
    this.forces.set(
      "scrape",
      clampShare(this.contactImpulse / scrape.fullImpulse)
    );
    for (const name of HOLDS) {
      let on = false;
      if (name === "nitro") on = alive && truck.boostActive;
      if (name === "drift") on = this.drifting;
      if (name === "brake") on = this.braking;
      if (name === "scrape") on = scraping;
      this.hold(name, on, this.forces.get(name) ?? 0);
    }
    this.backfire(alive ? throttle : 0, rpmShare);
  }

  /** The player truck lands after a jump. A higher fall is louder. */
  land(fallSpeed: number, muted: boolean): void {
    const { minFallSpeed: min, fullFallSpeed: full } = this.tuning.landing;
    if (fallSpeed < min) return;
    this.shot(
      "landing",
      0.3 + 0.7 * clampShare((fallSpeed - min) / (full - min)),
      muted
    );
  }

  /** A truck is destroyed `distance` m from the player. */
  destroyed(distance: number, muted: boolean): void {
    const { hearingMeters, farLoudness } = this.tuning.explosion;
    const near = 1 - clampShare(distance / hearingMeters);
    this.shot("explosion", farLoudness + (1 - farLoudness) * near, muted);
  }

  /** A hit or a wall hit of the player truck. A contact that continues makes the scrape. */
  contact(impulse: number): void {
    const now = this.context.currentTime;
    if (now - this.contactLast >= this.tuning.scrape.holdSeconds) {
      this.contactStart = now;
      this.contactImpulse = 0;
    }
    this.contactLast = now;
    this.contactImpulse = Math.max(this.contactImpulse * 0.8, impulse);
  }

  dispose(): void {
    for (const name of HOLDS) this.hold(name, false, 0);
  }

  /** A pop after a lift of the throttle at high rpm, not more often than `cooldownSeconds`. */
  private backfire(throttle: number, rpmShare: number): void {
    const tuning = this.tuning.backfire;
    if (throttle >= tuning.highThrottle) this.liftArmed = true;
    if (!this.liftArmed || throttle > tuning.lowThrottle) return;
    this.liftArmed = false;
    const now = this.context.currentTime;
    if (rpmShare < tuning.minRpmShare || now < this.backfireAt) return;
    this.backfireAt = now + tuning.cooldownSeconds;
    // AIDEV-NOTE: Audio only. It does not need the generator of the sim.
    if (Math.random() < tuning.chance) this.shot("backfire", 1, false);
  }

  private hold(name: HoldName, on: boolean, force: number): void {
    const voice = this.voices.get(name);
    if (on && !voice) {
      this.voices.set(name, this.start(name, 1, force, 0));
    } else if (on && voice) {
      this.force(voice, force);
    } else if (!on && voice) {
      this.stop(name, voice);
      this.voices.delete(name);
    }
  }

  private shot(name: TruckSoundName, loudness: number, muted: boolean): void {
    if (muted || this.context.state !== "running") return;
    const versions = this.tuning.sounds[name].layers[0].urls.length;
    this.start(name, loudness, 1, Math.floor(Math.random() * versions));
  }

  /** The lab player: layers → drive → lowpass → volume. */
  private start(
    name: TruckSoundName,
    loudness: number,
    force: number,
    version: number
  ): Voice {
    const { context } = this;
    const pad = this.tuning.sounds[name];
    const plain = pad.plain ?? false;
    const sum = new GainNode(context, {
      gain: plain ? 1 : dbGain(pad.driveDb) / 4,
    });
    const shaper = new WaveShaperNode(context, {
      curve: DRIVE_CURVE,
      oversample: "2x",
    });
    const lowpass = new BiquadFilterNode(context, {
      type: "lowpass",
      Q: 0.5,
      frequency: 20000,
    });
    const out = new GainNode(context, { gain: pad.trim * loudness });
    (plain ? sum : sum.connect(shaper)).connect(lowpass);
    lowpass.connect(out).connect(this.output);
    const voice: Voice = {
      sum,
      out,
      lowpass,
      loops: [],
      rate: 2 ** (pad.pitchSemitones / 12),
      trim: pad.trim * loudness,
      plain,
      stopped: false,
    };
    const now = context.currentTime;
    for (const layer of pad.layers) {
      if (layer.when === "end") continue;
      const source = this.play(layer, version, sum, now, voice.rate);
      if (!source || layer.when !== "hold") continue;
      voice.loops.push(source);
    }
    if (pad.hold) {
      this.force(voice, force, 0);
    }
    return voice;
  }

  /** A larger force: louder, brighter and a little higher. Only hold sounds have a force. */
  private force(voice: Voice, force: number, seconds = 0.04): void {
    const now = this.context.currentTime;
    const gain = voice.plain
      ? voice.trim * force
      : voice.trim * dbGain(-9 * (1 - force));
    const cutoff = voice.plain ? 20000 : 1400 * 12 ** force;
    const rate = voice.plain ? voice.rate : voice.rate * (0.9 + 0.15 * force);
    if (seconds === 0) {
      voice.out.gain.value = gain;
      voice.lowpass.frequency.value = cutoff;
    } else {
      voice.out.gain.setTargetAtTime(gain, now, seconds);
      voice.lowpass.frequency.setTargetAtTime(cutoff, now, seconds);
    }
    for (const { source } of voice.loops) {
      source.playbackRate.setTargetAtTime(rate, now, 0.05);
    }
  }

  private stop(name: HoldName, voice: Voice): void {
    if (voice.stopped) return;
    voice.stopped = true;
    const now = this.context.currentTime;
    for (const { source, gain } of voice.loops) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, 0.045);
      source.stop(now + 0.4);
    }
    voice.out.gain.setTargetAtTime(voice.trim, now, 0.02);
    voice.lowpass.frequency.setTargetAtTime(20000, now, 0.02);
    for (const layer of this.tuning.sounds[name].layers) {
      if (layer.when === "end")
        this.play(layer, 0, voice.sum, now + 0.01, voice.rate);
    }
  }

  private play(
    layer: Readonly<LayerTuning>,
    version: number,
    destination: AudioNode,
    at: number,
    rate: number
  ): { source: AudioBufferSourceNode; gain: GainNode } | null {
    const buffer = this.buffers.get(layer.urls[version] ?? layer.urls[0]);
    if (!buffer) return null;
    const hold = layer.when === "hold";
    const source = new AudioBufferSourceNode(this.context, {
      buffer,
      loop: hold,
      playbackRate: rate,
    });
    const gain = new GainNode(this.context, {
      gain: hold ? 0 : dbGain(layer.levelDb),
    });
    source.connect(gain).connect(destination);
    if (hold) {
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(
        dbGain(layer.levelDb),
        at + (layer.attackSeconds ?? 0.05)
      );
      source.start(at, Math.random() * buffer.duration);
    } else {
      source.start(at);
    }
    return { source, gain };
  }

  private load(url: string): void {
    loadSample(this.context, url)
      .then((buffer) => this.buffers.set(url, buffer))
      .catch(console.error);
  }
}
