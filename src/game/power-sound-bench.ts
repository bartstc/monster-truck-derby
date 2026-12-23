import { BurningSound } from "@/audio/burning-sound";
import { EngineSound } from "@/audio/engine-sound";
import { ImpactSound } from "@/audio/impact-sound";
import { PowerSound } from "@/audio/power-sound";
import burningSoundData from "@/data/burning-sound.json";
import engineSoundData from "@/data/engine-sound.json";
import impactSoundData from "@/data/impact-sound.json";
import { createPowerSoundBenchPanel } from "@/debug/power-sound-bench-panel";
import { powerOf } from "@/sim/powers/update-powers";
import { type TruckState } from "@/sim/types";
import { useSoundStore } from "@/ui/stores/sound-store";

import {
  loopSecondsOf,
  POWER_SOUNDS,
  type PowerSoundSpec,
} from "./power-sounds";
import { getMixer } from "./session-mixer";
import { TRUCK_TYPES } from "./truck-types";

/** The time of the loop in the full sequence, in s. A shorter power plays its full time. */
const SEQUENCE_LOOP_SECONDS = 2;
/** The impulse of the crash on the strike: a huge crash, as the test crash of the tuning panel. */
const STRIKE_CRASH_IMPULSE = 60000;

/**
 * The listening lab of the power sounds in the garage (dev only). It plays the sounds of the power of the selected
 * truck over an optional idle engine, because a strike is only correct in context. It uses the same calls as the match.
 */
// AIDEV-NOTE: Dev only. A truck change renders the takes of its power again, so the change can take some 100 ms.
export class PowerSoundBench {
  private readonly bus = getMixer().createSfxBus();
  private readonly engine = new EngineSound(
    this.bus.context,
    this.bus.input,
    TRUCK_TYPES.junkburner,
    structuredClone(engineSoundData)
  );
  private readonly impact = new ImpactSound(
    this.bus.context,
    this.bus.input,
    structuredClone(impactSoundData)
  );
  private type = "";
  private power: PowerSoundSpec | null = null;
  private sound: PowerSound | null = null;
  private seconds = 0;
  /** The crackle of the target. Only Ignite has it. */
  private burning: BurningSound | null = null;
  private burnSeconds = 0;
  /** The target burns until this time, in ms of `performance.now()`. */
  private burnUntilMs = 0;
  private disposePanel: (() => void) | null = null;
  private engineOn = false;
  /** The power is loaded or active until this time, in ms of `performance.now()`. */
  private activeUntilMs = 0;
  private timer = 0;

  /** Call it one time for each frame of the garage, with the selected truck type. */
  update(
    type: string,
    prev: Readonly<TruckState>,
    curr: Readonly<TruckState>
  ): void {
    if (type !== this.type) this.select(type);
    const muted = this.muted();
    this.engine.update(prev, curr, 0, muted || !this.engineOn);
    this.sound?.update(performance.now() < this.activeUntilMs, muted);
    this.burning?.update(0, !muted && performance.now() < this.burnUntilMs, 0);
  }

  dispose(): void {
    this.clear();
    this.engine.dispose();
    this.bus.dispose();
  }

  private select(type: string): void {
    this.clear();
    this.type = type;
    const tuning = TRUCK_TYPES[type] ?? TRUCK_TYPES.junkburner;
    const id = powerOf(tuning);
    if (!id) return;
    const power = POWER_SOUNDS[id];
    this.power = power;
    this.seconds = loopSecondsOf(tuning);
    const recipe = power.recipe(this.seconds);
    this.sound = new PowerSound(this.bus.context, this.bus.input, recipe);
    if (tuning.ignite) {
      this.burnSeconds = tuning.ignite.burnSeconds;
      this.burning = new BurningSound(
        this.bus.context,
        this.bus.input,
        burningSoundData,
        1
      );
    }
    this.disposePanel = createPowerSoundBenchPanel({
      title: `Power sound bench: ${type} (${id})`,
      loopSeconds: this.seconds,
      crash: power.crash,
      layer: (recipe.renderStrike ?? recipe.samples) !== undefined,
      extra: recipe.renderExtra !== undefined,
      end: recipe.renderEnd !== undefined,
      engineOn: this.engineOn,
      onLoop: () => this.activate(this.seconds),
      onStrike: () => this.strike(),
      onExtra: () => this.sound?.extra(0, this.muted()),
      onEnd: () => this.sound?.end(0, this.muted()),
      onSequence: () => this.sequence(),
      onEngine: (on) => (this.engineOn = on),
    });
  }

  private clear(): void {
    window.clearTimeout(this.timer);
    this.activeUntilMs = 0;
    this.disposePanel?.();
    this.disposePanel = null;
    this.sound?.dispose();
    this.sound = null;
    this.burning?.dispose();
    this.burning = null;
    this.burnUntilMs = 0;
    this.power = null;
  }

  private muted(): boolean {
    return useSoundStore.getState().muted;
  }

  private activate(seconds: number): void {
    window.clearTimeout(this.timer);
    // A start during the loop only makes it longer: the loop starts only when the power goes from off to on.
    this.activeUntilMs = performance.now() + seconds * 1000;
  }

  /** As a strike of the player in a match: the loop stops (if the power ends), then the crash, the layer and the duck. */
  private strike(): void {
    const { power, sound } = this;
    if (!power || !sound) return;
    const muted = this.muted();
    window.clearTimeout(this.timer);
    if (power.strikeEndsLoop) {
      this.activeUntilMs = 0;
      sound.stop();
    }
    sound.strike(0, muted);
    this.burnUntilMs = performance.now() + this.burnSeconds * 1000;
    if (power.crash) this.impact.hit(null, STRIKE_CRASH_IMPULSE, 0, muted);
    this.engine.duck(power.duck.db, power.duck.seconds);
  }

  private sequence(): void {
    const seconds = Math.min(SEQUENCE_LOOP_SECONDS, this.seconds);
    this.activate(this.seconds);
    this.timer = window.setTimeout(() => this.strike(), seconds * 1000);
  }
}
