import { EngineSound } from "@/audio/engine-sound";
import junkyard from "@/data/arenas/junkyard.json";
import cameraData from "@/data/camera.json";
import combatData from "@/data/combat.json";
import engineSoundData from "@/data/engine-sound.json";
import keyBindings from "@/data/key-bindings.json";
import renderData from "@/data/render.json";
import defaultTruck from "@/data/trucks/default.json";
import type { DebugTools } from "@/debug/debug-tools";
import { Keyboard } from "@/input/keyboard";
import { Renderer } from "@/render/renderer";
import { createWeather, DEFAULT_WEATHER } from "@/render/weather";
import { type ArenaData } from "@/sim/arena";
import { Sim } from "@/sim/sim";
import { type InputCommand } from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";
import { useHudStore } from "@/ui/stores/hud-store";
import { useSoundStore } from "@/ui/stores/sound-store";

import { FixedStepClock } from "./fixed-step-clock";
import { readMatchParams } from "./match-params";

const PLAYER_ID = 1;
/** A truck that stands still, for the hits of milestone 1. */
const TARGET_ID = 2;
/** The HUD gets new values at 10 Hz. */
const HUD_TICKS = 6;

/** Connects the layers and owns the frame loop. */
export class Game {
  // Copies, because the tuning panel changes them.
  private readonly arena: ArenaData = structuredClone(junkyard);
  private readonly truckTuning: TruckTuning = structuredClone(defaultTruck);
  private readonly combatTuning = structuredClone(combatData);
  private readonly cameraTuning = structuredClone(cameraData);
  private readonly renderTuning = structuredClone(renderData);
  private readonly weather = createWeather(DEFAULT_WEATHER);
  private readonly soundTuning = structuredClone(engineSoundData);
  private readonly params = readMatchParams(window.location.search);

  private readonly clock = new FixedStepClock();
  private readonly renderer: Renderer;
  private readonly engineSound: EngineSound;
  private readonly keyboard = new Keyboard(window, keyBindings);
  private readonly command: InputCommand = {
    tick: 0,
    entity: PLAYER_ID,
    throttle: 0,
    steer: 0,
    brake: false,
    handbrake: false,
    boost: false,
    jump: false,
    flip: false,
  };
  private readonly commands: readonly InputCommand[] = [this.command];
  private sim: Sim | null = null;
  private debugTools: DebugTools | null = null;
  private frameId = 0;
  private lastFrameMs: number | null = null;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.renderer = new Renderer(container, this.arena, this.cameraTuning, {
      ...this.renderTuning,
      ...this.weather,
    });
    this.engineSound = new EngineSound(this.truckTuning, this.soundTuning);
  }

  /** Loads the physics, and then starts the loop. Does nothing after `dispose()`. */
  async start(): Promise<void> {
    await this.respawn();
    await this.loadDebugTools();
    if (this.disposed) return;
    this.frameId = requestAnimationFrame(this.frame);
  }

  /** You can call this more than once. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.keyboard.dispose();
    this.debugTools?.dispose();
    this.engineSound.dispose();
    this.renderer.dispose();
    this.sim?.dispose();
  }

  /** Starts a new sim with the current tuning. */
  private async respawn(): Promise<void> {
    const sim = await Sim.create({
      seed: this.params.seed,
      arena: this.arena,
      combat: this.combatTuning,
      trucks: [
        {
          type: "default",
          tuning: this.truckTuning,
          point: this.arena.spawns[0],
        },
        {
          type: "default",
          tuning: this.truckTuning,
          point: this.arena.spawns[1],
        },
      ],
    });
    // AIDEV-NOTE: StrictMode can call dispose() during the wait. Then nothing else frees this sim.
    if (this.disposed) {
      sim.dispose();
      return;
    }
    this.sim?.dispose();
    this.sim = sim;
    // The target first, because the last spawn moves the camera.
    for (const id of [TARGET_ID, PLAYER_ID]) {
      this.renderer.spawnTruck(id, structuredClone(this.truckTuning.body));
    }
  }

  // AIDEV-NOTE: The DEV check must be in the function with the import. If it is not, the build keeps the chunk.
  private async loadDebugTools(): Promise<void> {
    if (!import.meta.env.DEV) return;
    const { DebugTools } = await import("@/debug/debug-tools");
    if (this.disposed) return;
    this.debugTools = new DebugTools(this.renderer, {
      groups: {
        truck: this.truckTuning,
        combat: this.combatTuning,
        camera: this.cameraTuning,
        render: this.renderTuning,
        engineSound: this.soundTuning.mix,
      },
      weather: this.weather,
      arena: this.arena,
      onRespawn: () => {
        this.respawn().catch(console.error);
      },
    });
  }

  private readonly step = (): void => {
    if (!this.sim) return;
    this.keyboard.read(this.command);
    this.command.tick = this.sim.curr.tick;
    this.sim.step(this.commands);
    const [player] = this.sim.curr.trucks;
    if (this.sim.curr.tick % HUD_TICKS === 0) {
      useHudStore.setState({ hp: player.hp, maxHp: player.maxHp });
    }
  };

  private readonly frame = (nowMs: number): void => {
    this.frameId = requestAnimationFrame(this.frame);
    if (!this.sim) return;

    const deltaSeconds = (nowMs - (this.lastFrameMs ?? nowMs)) / 1000;
    this.lastFrameMs = nowMs;
    const alpha = this.clock.advance(nowMs, this.step);
    this.debugTools?.update(this.sim);
    const [prevTruck] = this.sim.prev.trucks;
    const [truck] = this.sim.curr.trucks;
    const { muted } = useSoundStore.getState();
    const silent = muted || truck.hp === 0;
    this.engineSound.update(prevTruck, truck, this.command.throttle, silent);
    this.renderer.draw(this.sim.prev, this.sim.curr, alpha, deltaSeconds);
  };
}
