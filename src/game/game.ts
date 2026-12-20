import { EngineSound } from "@/audio/engine-sound";
import { ImpactSound } from "@/audio/impact-sound";
import aiData from "@/data/ai.json";
import junkyard from "@/data/arenas/junkyard.json";
import cameraData from "@/data/camera.json";
import combatData from "@/data/combat.json";
import engineSoundData from "@/data/engine-sound.json";
import impactSoundData from "@/data/impact-sound.json";
import keyBindings from "@/data/key-bindings.json";
import renderData from "@/data/render.json";
import defaultTruck from "@/data/trucks/default.json";
import type { DebugTools } from "@/debug/debug-tools";
import { Keyboard } from "@/input/keyboard";
import { Renderer } from "@/render/renderer";
import { createWeather, DEFAULT_WEATHER } from "@/render/weather";
import { Bots } from "@/sim/ai/bots";
import { type ArenaData } from "@/sim/arena";
import { Sim } from "@/sim/sim";
import { type InputCommand, type SimEvent } from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";
import { useHudStore } from "@/ui/stores/hud-store";
import { useSoundStore } from "@/ui/stores/sound-store";

import { FixedStepClock } from "./fixed-step-clock";
import { readMatchParams } from "./match-params";

const PLAYER_ID = 1;
/** The match has one truck at each spawn of the arena. The player has the first spawn. */
const BOT_DIFFICULTY = "normal";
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
  private readonly impactTuning = structuredClone(impactSoundData);
  private readonly aiTuning = structuredClone(aiData);
  private readonly params = readMatchParams(window.location.search);

  private readonly clock = new FixedStepClock();
  private readonly renderer: Renderer;
  private readonly engineSound: EngineSound;
  private readonly impactSound: ImpactSound;
  /** The picture stays the same until this time, in ms. */
  private hitstopUntilMs = 0;
  private nowMs = 0;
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
  private commands: readonly InputCommand[] = [this.command];
  private sim: Sim | null = null;
  private bots: Bots | null = null;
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
    this.impactSound = new ImpactSound(this.impactTuning);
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
    this.impactSound.dispose();
    this.renderer.dispose();
    this.sim?.dispose();
  }

  /** Starts a new sim with the current tuning. */
  private async respawn(): Promise<void> {
    const sim = await Sim.create({
      seed: this.params.seed,
      arena: this.arena,
      combat: this.combatTuning,
      trucks: this.arena.spawns.map((point) => ({
        type: "default",
        tuning: this.truckTuning,
        point,
      })),
    });
    // AIDEV-NOTE: StrictMode can call dispose() during the wait. Then nothing else frees this sim.
    if (this.disposed) {
      sim.dispose();
      return;
    }
    this.sim?.dispose();
    this.sim = sim;
    const ids = sim.curr.trucks.map((t) => t.id);
    const botIds = ids.filter((id) => id !== PLAYER_ID);
    this.bots = new Bots(this.aiTuning, this.arena, {
      seed: this.params.seed,
      ids: botIds,
      humanId: PLAYER_ID,
      difficulty: BOT_DIFFICULTY,
      truckCount: ids.length,
    });
    this.commands = [this.command, ...this.bots.commands];
    // The bots first, because the last spawn moves the camera.
    for (const id of [...botIds, PLAYER_ID]) {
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
        impactSound: this.impactTuning,
        ai: this.aiTuning,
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
    this.bots?.think(this.sim.curr, this.sim.events);
    this.sim.step(this.commands);
    for (const event of this.sim.events) this.react(event, this.sim.curr.tick);
    const [player] = this.sim.curr.trucks;
    if (this.sim.curr.tick % HUD_TICKS === 0) {
      useHudStore.setState({ hp: player.hp, maxHp: player.maxHp });
    }
  };

  /** Effects and sounds. Only presentation: nothing here changes the sim. */
  private react(event: Readonly<SimEvent>, tick: number): void {
    const { muted } = useSoundStore.getState();
    if (event.t === "landed" && event.e === PLAYER_ID) {
      this.impactSound.land(event.fallSpeed, muted);
    }
    if (event.t !== "hit") return;
    this.renderer.hit(event.pos, event.dmg, tick);
    this.impactSound.hit(event.impulse, muted);
    const { largeHitDamage, hitstopSeconds } = this.cameraTuning;
    const player = event.a === PLAYER_ID || event.b === PLAYER_ID;
    if (!player || (event.dmg < largeHitDamage && !event.crush)) return;
    this.renderer.impact(Math.min(1, event.dmg / (largeHitDamage * 2.5)));
    this.hitstopUntilMs = this.nowMs + hitstopSeconds * 1000;
  }

  private readonly frame = (nowMs: number): void => {
    this.frameId = requestAnimationFrame(this.frame);
    if (!this.sim) return;

    this.nowMs = nowMs;
    const deltaSeconds = (nowMs - (this.lastFrameMs ?? nowMs)) / 1000;
    this.lastFrameMs = nowMs;
    const alpha = this.clock.advance(nowMs, this.step);
    this.debugTools?.update(this.sim);
    const [prevTruck] = this.sim.prev.trucks;
    const [truck] = this.sim.curr.trucks;
    const { muted } = useSoundStore.getState();
    const silent = muted || truck.hp === 0;
    this.engineSound.update(prevTruck, truck, this.command.throttle, silent);
    // AIDEV-NOTE: The hitstop stops only the picture. The sim continues, and the next picture jumps to it.
    if (nowMs < this.hitstopUntilMs) return;
    this.renderer.draw(this.sim.prev, this.sim.curr, alpha, deltaSeconds);
  };
}
