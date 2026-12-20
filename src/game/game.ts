import { EngineSound } from "@/audio/engine-sound";
import { ImpactSound } from "@/audio/impact-sound";
import aiData from "@/data/ai.json";
import junkyard from "@/data/arenas/junkyard.json";
import cameraData from "@/data/camera.json";
import combatData from "@/data/combat.json";
import engineSoundData from "@/data/engine-sound.json";
import impactSoundData from "@/data/impact-sound.json";
import keyBindings from "@/data/key-bindings.json";
import matchData from "@/data/match.json";
import renderData from "@/data/render.json";
import defaultTruck from "@/data/trucks/default.json";
import type { DebugTools } from "@/debug/debug-tools";
import { Keyboard } from "@/input/keyboard";
import { Renderer } from "@/render/renderer";
import { createWeather, DEFAULT_WEATHER } from "@/render/weather";
import { Bots } from "@/sim/ai/bots";
import { type ArenaData } from "@/sim/arena";
import { DT } from "@/sim/constants";
import { winnerOf } from "@/sim/match/winner-of";
import { Sim } from "@/sim/sim";
import { type InputCommand, type SimEvent } from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";
import { useHudStore } from "@/ui/stores/hud-store";
import { MAP_FIELDS, useMapStore } from "@/ui/stores/map-store";
import { type ResultRow, useResultsStore } from "@/ui/stores/results-store";
import { useScreenStore } from "@/ui/stores/screen-store";
import { useSetupStore } from "@/ui/stores/setup-store";
import { useSoundStore } from "@/ui/stores/sound-store";

import { FixedStepClock } from "./fixed-step-clock";
import { readMatchParams } from "./match-params";

const PLAYER_ID = 1;
/** The player has the first spawn, and the bots have the next spawns. */
const ticks = (seconds: number): number => Math.round(seconds / DT);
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
  /** The statistics of the results, with the same index as the trucks. */
  private kos: number[] = [];
  private crushes: number[] = [];
  private damage: number[] = [];
  private eliminatedTick: number[] = [];
  /** The tick when the match got a winner or a draw, or 0. */
  private endTick = 0;
  private finished = false;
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
    const setup = useSetupStore.getState();
    this.truckTuning.maxHp = setup.maxHp;
    const spawns = this.arena.spawns.slice(0, setup.bots + 1);
    const sim = await Sim.create({
      seed: this.params.seed,
      arena: this.arena,
      combat: this.combatTuning,
      startTick: ticks(matchData.countdownSeconds),
      trucks: spawns.map((point) => ({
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
      difficulty: setup.difficulty,
      truckCount: ids.length,
    });
    this.commands = [this.command, ...this.bots.commands];
    this.kos = ids.map(() => 0);
    this.crushes = ids.map(() => 0);
    this.damage = ids.map(() => 0);
    this.eliminatedTick = ids.map(() => 0);
    this.endTick = 0;
    this.finished = false;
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
    if (!this.sim || this.finished) return;
    this.keyboard.read(this.command);
    this.command.tick = this.sim.curr.tick;
    this.bots?.think(this.sim.curr, this.sim.events);
    this.sim.step(this.commands);
    const { tick } = this.sim.curr;
    for (const event of this.sim.events) {
      this.count(event, tick);
      this.react(event, tick);
    }
    if (this.endTick === 0 && winnerOf(this.sim.curr) !== 0) {
      this.endTick = tick;
    }
    if (
      this.endTick > 0 &&
      tick >= this.endTick + ticks(matchData.resultsDelaySeconds)
    ) {
      this.finish();
      return;
    }
    const [player] = this.sim.curr.trucks;
    if (tick % HUD_TICKS === 0) {
      useHudStore.setState({
        hp: player.hp,
        maxHp: player.maxHp,
        banner: this.banner(tick),
        kos: this.kos[PLAYER_ID - 1],
        boost: player.boostMeter,
        shield: Math.ceil(player.shieldTicks * DT),
        speed: Math.abs(player.speed),
      });
      this.writeMap();
    }
  };

  /** Changes the array of the map store in place, and then increases its version. */
  private writeMap(): void {
    if (!this.sim) return;
    const { trucks } = this.sim.curr;
    const map = useMapStore.getState();
    map.trucks.length = trucks.length * MAP_FIELDS;
    for (let i = 0; i < trucks.length; i++) {
      const t = trucks[i];
      const o = i * MAP_FIELDS;
      map.trucks[o] = t.pos.x;
      map.trucks[o + 1] = t.pos.z;
      map.trucks[o + 2] = t.hp > 0 ? 1 : 0;
      map.trucks[o + 3] = t.id === PLAYER_ID ? 1 : 0;
    }
    useMapStore.setState({ version: map.version + 1 });
  }

  private banner(tick: number): string {
    const start = ticks(matchData.countdownSeconds);
    if (tick <= start) return String(Math.ceil((start - tick) * DT) || 1);
    return tick <= start + ticks(matchData.goSeconds) ? "GO!" : "";
  }

  /** The statistics for the results. */
  private count(event: Readonly<SimEvent>, tick: number): void {
    if (event.t === "hit") {
      this.damage[event.a - 1] += event.dmg;
      if (event.crush) this.crushes[event.a - 1] += 1;
    }
    if (event.t === "eliminated") {
      this.eliminatedTick[event.e - 1] = tick;
      if (event.by !== undefined) this.kos[event.by - 1] += 1;
    }
  }

  // AIDEV-NOTE: The place sorts by the tick of the elimination. A truck that is not eliminated has the best place.
  private finish(): void {
    if (!this.sim) return;
    this.finished = true;
    const winner = winnerOf(this.sim.curr);
    const nameOf = (id: number): string =>
      id === PLAYER_ID ? "You" : `Bot ${id - 1}`;
    const rows: ResultRow[] = this.sim.curr.trucks
      .map((truck, i) => ({
        id: truck.id,
        name: nameOf(truck.id),
        place: 0,
        kos: this.kos[i],
        crushes: this.crushes[i],
        damage: this.damage[i],
      }))
      .sort(
        (a, b) =>
          (this.eliminatedTick[b.id - 1] || Infinity) -
            (this.eliminatedTick[a.id - 1] || Infinity) || a.id - b.id
      )
      .map((row, i) => ({ ...row, place: i + 1 }));
    useResultsStore.setState({
      winner: winner > 0 ? nameOf(winner) : "",
      playerWon: winner === PLAYER_ID,
      rows,
    });
    useScreenStore.getState().goTo("results");
  }

  /** Effects and sounds. Only presentation: nothing here changes the sim. */
  private react(event: Readonly<SimEvent>, tick: number): void {
    const { muted } = useSoundStore.getState();
    if (event.t === "landed" && event.e === PLAYER_ID) {
      this.impactSound.land(event.fallSpeed, muted);
    }
    if (event.t === "pickup") this.renderer.pickup(event.e, event.kind, tick);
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
