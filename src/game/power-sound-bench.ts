import { EngineSound } from "@/audio/engine-sound";
import { ImpactSound } from "@/audio/impact-sound";
import { ThunderSound } from "@/audio/thunder-sound";
import engineSoundData from "@/data/engine-sound.json";
import impactSoundData from "@/data/impact-sound.json";
import thunderSoundData from "@/data/thunder-sound.json";
import { createPowerSoundBenchPanel } from "@/debug/power-sound-bench-panel";
import { type TruckState } from "@/sim/types";
import { useSoundStore } from "@/ui/stores/sound-store";

import { TRUCK_TYPES } from "./truck-types";

/** The time of the loaded punch in the full sequence, in s. */
const SEQUENCE_LOAD_SECONDS = 2;
/** The impulse of the crash on the strike: a huge crash, as the test crash of the tuning panel. */
const STRIKE_CRASH_IMPULSE = 60000;

/**
 * The listening lab of the power sounds in the garage (dev only). It plays the power sounds over an optional idle
 * engine, because a strike is only correct in context. It uses the same calls as the match.
 */
// AIDEV-NOTE: Dev only. Add the next power here when it gets its sounds.
export class PowerSoundBench {
  private readonly engine = new EngineSound(
    TRUCK_TYPES.default,
    structuredClone(engineSoundData)
  );
  private readonly impact = new ImpactSound(
    this.engine.context,
    structuredClone(impactSoundData)
  );
  private readonly thunder = new ThunderSound(
    this.engine.context,
    structuredClone(thunderSoundData)
  );
  private readonly disposePanel: () => void;
  private engineOn = false;
  /** The punch is loaded until this time, in ms of `performance.now()`. */
  private loadedUntilMs = 0;
  private timer = 0;

  constructor() {
    this.disposePanel = createPowerSoundBenchPanel({
      onLoop: () => this.load(thunderSoundData.loop.seconds),
      onStrike: () => this.strike(),
      onSequence: () => this.sequence(),
      onEngine: (on) => (this.engineOn = on),
    });
  }

  /** Call it one time for each frame of the garage. */
  update(prev: Readonly<TruckState>, curr: Readonly<TruckState>): void {
    const muted = this.muted();
    this.engine.update(prev, curr, 0, muted || !this.engineOn);
    this.thunder.update(performance.now() < this.loadedUntilMs, muted);
  }

  dispose(): void {
    window.clearTimeout(this.timer);
    this.disposePanel();
    this.thunder.dispose();
    this.engine.dispose();
  }

  private muted(): boolean {
    return useSoundStore.getState().muted;
  }

  private load(seconds: number): void {
    window.clearTimeout(this.timer);
    // A load during a load only makes it longer: the loop starts only when the punch goes from empty to loaded.
    this.loadedUntilMs = performance.now() + seconds * 1000;
  }

  /** As a strike of the player in a match: the loop stops, then the crash, the bolts and the duck. */
  private strike(): void {
    const muted = this.muted();
    const { duck } = thunderSoundData;
    window.clearTimeout(this.timer);
    this.loadedUntilMs = 0;
    this.thunder.stop();
    this.thunder.strike(0, muted);
    this.impact.hit(null, STRIKE_CRASH_IMPULSE, 0, muted);
    this.engine.duck(duck.db, duck.seconds);
  }

  private sequence(): void {
    this.load(SEQUENCE_LOAD_SECONDS + 1);
    this.timer = window.setTimeout(
      () => this.strike(),
      SEQUENCE_LOAD_SECONDS * 1000
    );
  }
}
