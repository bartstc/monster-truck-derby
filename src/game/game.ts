import { BurningSound } from "@/audio/burning-sound";
import { EngineSound } from "@/audio/engine-sound";
import { ImpactSound } from "@/audio/impact-sound";
import { PowerSound } from "@/audio/power-sound";
import { TrapSound } from "@/audio/trap-sound";
import { TruckSounds } from "@/audio/truck-sounds";
import aiData from "@/data/ai.json";
import burningSoundData from "@/data/burning-sound.json";
import cameraData from "@/data/camera.json";
import combatData from "@/data/combat.json";
import gamepadData from "@/data/gamepad.json";
import impactSoundData from "@/data/impact-sound.json";
import keyBindings from "@/data/key-bindings.json";
import matchData from "@/data/match.json";
import netData from "@/data/net.json";
import obstaclesData from "@/data/obstacles.json";
import pointerData from "@/data/pointers.json";
import renderData from "@/data/render.json";
import strikeData from "@/data/strikes.json";
import touchData from "@/data/touch.json";
import trapSoundData from "@/data/trap-sound.json";
import type { DebugTools } from "@/debug/debug-tools";
import { GamepadInput } from "@/input/gamepad-input";
import { Keyboard } from "@/input/keyboard";
import { RollbackSession } from "@/net/rollback-session";
import { PoseSmoothing } from "@/render/pose-smoothing";
import { type ArenaScene, Renderer } from "@/render/renderer";
import { StrikePaint } from "@/render/strike-paint";
import { TruckNames } from "@/render/truck-names";
import { TruckPointers } from "@/render/truck-pointers";
import { createWeather } from "@/render/weather";
import { Bots } from "@/sim/ai/bots";
import { type ArenaData } from "@/sim/arena";
import { DT } from "@/sim/constants";
import { winnerOf } from "@/sim/match/winner-of";
import { forwardOf } from "@/sim/math/vec";
import { breaksIce } from "@/sim/powers/shatter";
import { cooldownOf, powerOf } from "@/sim/powers/update-powers";
import { Sim } from "@/sim/sim";
import {
  type EntityId,
  type InputCommand,
  type PowerId,
  type SimEvent,
  type TruckState,
  type Vec3,
} from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";
import { useHudStore } from "@/ui/stores/hud-store";
import { BARREL_FIELDS, MAP_FIELDS, useMapStore } from "@/ui/stores/map-store";
import { useOnlineStore } from "@/ui/stores/online-store";
import { usePauseStore } from "@/ui/stores/pause-store";
import { type ResultRow, useResultsStore } from "@/ui/stores/results-store";
import { useScreenStore } from "@/ui/stores/screen-store";
import { useSetupStore } from "@/ui/stores/setup-store";
import { useSoundStore } from "@/ui/stores/sound-store";

import { createArenaScene } from "./arenas";
import { FixedStepClock } from "./fixed-step-clock";
import { readMatchParams } from "./match-params";
import { planOffline, planOnline } from "./match-plan";
import { getOnlineMatch } from "./online-room";
import { isLooping, loopSecondsOf, POWER_SOUNDS } from "./power-sounds";
import { readTouch } from "./read-touch";
import { getMixer } from "./session-mixer";
import { getMusic, musicTuning } from "./session-music";
import { Spectator } from "./spectator";
import { StrikeTracker } from "./strikes";
import { markersOf } from "./truck-markers";
import { TRUCK_TYPES } from "./truck-types";
import { engineTuningOf, truckSoundsTuningOf } from "./truck-voices";

const ticks = (seconds: number): number => Math.round(seconds / DT);
/** The HUD gets new values at 10 Hz. */
const HUD_TICKS = 6;
const DEG_PER_RAD = 180 / Math.PI;

const createSpectator = (playerId: EntityId): Spectator =>
  new Spectator(playerId, ticks(matchData.spectateDelaySeconds));

/** Connects the layers and owns the frame loop. */
export class Game {
  private readonly params = readMatchParams(window.location.search);
  /** Null in an offline match. */
  private readonly online = getOnlineMatch();
  private readonly plan = this.online
    ? planOnline(this.online.match.start, this.online.match.slot)
    : planOffline(this.params);
  /** The truck of this player. */
  private readonly localId = this.plan.localId;
  // Copies, because the tuning panel changes them.
  private readonly scene: ArenaScene = createArenaScene(this.plan.arenaId);
  private readonly arena: ArenaData = this.scene.arena;
  /** The tuning of each truck type, by the name of its file. */
  private readonly truckTunings: Record<string, TruckTuning> =
    structuredClone(TRUCK_TYPES);
  private readonly combatTuning = structuredClone(combatData);
  private readonly cameraTuning = structuredClone(cameraData);
  private readonly renderTuning = structuredClone(renderData);
  private readonly pointerTuning = structuredClone(pointerData);
  private readonly strikeTuning = structuredClone(strikeData);
  private readonly weather = createWeather(
    useSetupStore.getState().weather,
    this.plan.arenaId
  );
  /** The garage sets the type, so it cannot change during a match. */
  private readonly playerType = this.plan.types[this.localId - 1];
  private readonly soundTuning = engineTuningOf(this.playerType);
  private readonly impactTuning = structuredClone(impactSoundData);
  private readonly truckSoundsTuning = truckSoundsTuningOf(this.playerType);
  private readonly aiTuning = structuredClone(aiData);

  private readonly clock = new FixedStepClock();
  private readonly renderer: Renderer;
  private readonly truckNames: TruckNames;
  private readonly pointers: TruckPointers;
  private readonly strikePaint: StrikePaint;
  /** All sounds of this match go here. */
  private readonly bus = getMixer().createSfxBus();
  private readonly music = getMusic();
  private readonly musicState = { alive: 0, startCount: 0, health: 1 };
  private readonly engineSound: EngineSound;
  private readonly impactSound: ImpactSound;
  private readonly truckSounds: TruckSounds;
  /** The loop of the power of the player truck type. */
  private playerLoop: { type: string; sound: PowerSound } | null = null;
  /** The strike layer and the extra layer of each power in the match. Cryo has only the extra layer. */
  private readonly strikeSounds: Partial<Record<PowerId, PowerSound>> = {};
  /** The crackle of the burning trucks. Null in a match without Ignite. */
  private burningSound: BurningSound | null = null;
  /** Null in an arena without traps. */
  private trapSound: TrapSound | null = null;
  /** The picture stays the same until this time, in ms. */
  private hitstopUntilMs = 0;
  private nowMs = 0;
  private readonly keyboard = new Keyboard(window, keyBindings);
  private readonly gamepadTuning = structuredClone(gamepadData);
  private readonly gamepad = new GamepadInput(this.gamepadTuning);
  private readonly touchTuning = structuredClone(touchData);
  private readonly command: InputCommand = {
    tick: 0,
    entity: this.localId,
    throttle: 0,
    steer: 0,
    brake: false,
    handbrake: false,
    boost: false,
    power: false,
    flip: false,
  };
  private commands: readonly InputCommand[] = [this.command];
  private sim: Sim | null = null;
  private bots: Bots | null = null;
  private strikes: StrikeTracker | null = null;
  private spectator = createSpectator(this.localId);
  /** The colors of the trucks on the map and on the arrows, with the same index as the trucks. */
  private markers: readonly number[] = [];
  private readonly forward = { x: 0, y: 0, z: 0 };
  /** The statistics of the results, with the same index as the trucks. */
  private kos: number[] = [];
  private crushes: number[] = [];
  private damage: number[] = [];
  private eliminatedTick: number[] = [];
  /** The tick when the match got a winner or a draw, or 0. */
  private endTick = 0;
  private finished = false;
  /** Runs the sim of an online match. */
  private session: RollbackSession | null = null;
  /** The last tick of an online match, or 0. */
  private stopTick = 0;
  /** The confirmed events since the last tick, for the spectator of an online match. */
  private readonly confirmedEvents: Readonly<SimEvent>[] = [];
  /** The trucks for the spectator of an online match. Only a confirmed elimination changes `hp`, from 1 to 0. */
  private confirmedTrucks: { id: EntityId; hp: number }[] = [];
  private notice = "";
  private debugTools: DebugTools | null = null;
  private frameId = 0;
  private lastFrameMs: number | null = null;
  private disposed = false;
  private readonly unsubscribePause: () => void;

  constructor(container: HTMLElement) {
    this.renderer = new Renderer(container, this.scene, this.cameraTuning, {
      ...this.renderTuning,
      ...this.weather,
    });
    // After the renderer, because these canvases must be above the scene.
    this.truckNames = new TruckNames(container, this.scene.palette.ramps);
    this.pointers = new TruckPointers(
      container,
      this.scene.palette.ramps,
      matchData.trucks.map(({ marker }) => marker),
      this.pointerTuning
    );
    this.strikePaint = new StrikePaint(
      container,
      this.scene.palette.ramps,
      this.strikeTuning
    );
    const { context, input } = this.bus;
    this.engineSound = new EngineSound(
      context,
      input,
      this.truckTunings[this.playerType],
      this.soundTuning
    );
    this.impactSound = new ImpactSound(context, input, this.impactTuning);
    this.truckSounds = new TruckSounds(context, input, this.truckSoundsTuning);
    this.unsubscribePause = usePauseStore.subscribe(({ paused }) => {
      this.keyboard.setEnabled(!paused);
      this.gamepad.release();
      // An online match continues behind the menu.
      if (this.online) return;
      this.bus.setPaused(paused);
      this.music.setPaused(paused);
    });
    // The capture phase, because lil-gui stops the key events when its panel has the focus.
    window.addEventListener("keydown", this.onPauseKey, true);
    if (!this.online) window.addEventListener("blur", this.pause);
    window.addEventListener("gamepaddisconnected", this.onGamepadLost);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  /** Loads the physics, and then starts the loop. Does nothing after `dispose()`. */
  async start(): Promise<void> {
    this.music.load("arena").catch(console.error);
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
    window.removeEventListener("keydown", this.onPauseKey, true);
    window.removeEventListener("blur", this.pause);
    window.removeEventListener("gamepaddisconnected", this.onGamepadLost);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.unsubscribePause();
    this.music.stop();
    // The next track must not start with the sound of the pause.
    this.music.setPaused(false);
    usePauseStore.getState().setPaused(false);
    this.keyboard.dispose();
    this.debugTools?.dispose();
    this.truckSounds.dispose();
    this.playerLoop?.sound.dispose();
    for (const sound of Object.values(this.strikeSounds)) sound.dispose();
    this.burningSound?.dispose();
    this.trapSound?.dispose();
    this.engineSound.dispose();
    this.bus.dispose();
    this.truckNames.dispose();
    this.pointers.dispose();
    this.strikePaint.dispose();
    this.renderer.dispose();
    this.sim?.dispose();
  }

  private readonly onPauseKey = ({ code, repeat }: KeyboardEvent): void => {
    if (repeat || !keyBindings.pause.includes(code)) return;
    const { paused, setPaused } = usePauseStore.getState();
    setPaused(!paused);
  };

  private readonly pause = (): void => {
    usePauseStore.getState().setPaused(true);
  };

  private readonly onGamepadLost = (): void => {
    if (this.gamepad.inUse) this.pause();
  };

  private readonly onVisibility = (): void => {
    if (this.online) this.online.client.setPresent(!document.hidden);
    else if (document.hidden) this.pause();
  };

  /** Starts a new sim with the current tuning. */
  private async respawn(): Promise<void> {
    const { seed, maxHp, difficulty, types } = this.plan;
    for (const tuning of Object.values(this.truckTunings)) {
      tuning.maxHp = maxHp;
    }
    // AIDEV-NOTE: `?dummies` is a test match. The bots get the `dummySpawns` of `match.json` and never think.
    const spawns =
      this.params.dummies && !this.online
        ? [this.arena.spawns[0], ...matchData.dummySpawns]
        : this.arena.spawns.slice(0, types.length);
    const sim = await Sim.create({
      seed,
      arena: this.arena,
      combat: this.combatTuning,
      startTick: ticks(matchData.countdownSeconds),
      trucks: spawns.map((point, i) => ({
        type: types[i],
        tuning: this.truckTunings[types[i]],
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
    this.markers = markersOf(sim.curr.trucks.map((t) => t.type));
    this.truckNames.setNames(this.plan.names);
    this.music.startArena().catch(console.error);
    this.loadPowerSounds(sim.curr.trucks);
    this.loadTrapSound(sim.curr.trucks.length);
    const ids = sim.curr.trucks.map((t) => t.id);
    const botIds = ids.filter((id) => id !== this.localId);
    this.bots = new Bots(this.aiTuning, this.arena, {
      seed,
      // AIDEV-NOTE: Online, a bot can take each truck, and the session tells it which trucks have a human.
      ids: this.online ? ids : botIds,
      humans: this.online ? [] : [this.localId],
      difficulty,
      truckCount: ids.length,
    });
    this.commands = [this.command, ...this.bots.commands];
    this.resetMatch();
    if (this.online) this.startSession(sim, this.bots);
  }

  /** The start state of all that is not in the sim. */
  private resetMatch(): void {
    const { types } = this.plan;
    this.strikes = new StrikeTracker(
      this.strikeTuning,
      this.localId,
      this.truckTunings[this.playerType],
      types.length
    );
    this.spectator = createSpectator(this.localId);
    this.renderer.follow(this.localId);
    // The store keeps the text of the previous match.
    useHudStore.setState({ watching: "", notice: "" });
    this.notice = "";
    this.strikePaint.clear();
    this.kos = types.map(() => 0);
    this.crushes = types.map(() => 0);
    this.damage = types.map(() => 0);
    this.eliminatedTick = types.map(() => 0);
    this.confirmedTrucks = types.map((_, i) => ({ id: i + 1, hp: 1 }));
    this.confirmedEvents.length = 0;
    this.endTick = 0;
    this.stopTick = 0;
    this.finished = false;
    if (this.online) {
      this.renderer.smoothing = new PoseSmoothing(
        types.length,
        netData.smoothSeconds
      );
    }
    const ids = types.map((_, i) => i + 1);
    // The bots first, because the last spawn moves the camera.
    for (const id of [
      ...ids.filter((id) => id !== this.localId),
      this.localId,
    ]) {
      const type = types[id - 1];
      const {
        body,
        ignite,
        stampede,
        fullSend,
        spikes,
        plow,
        sting,
        wreckingBall,
        blades,
      } = this.truckTunings[type];
      const activeTicks = ticks(
        ignite?.activeSeconds ??
          stampede?.loadSeconds ??
          fullSend?.launchSeconds ??
          (spikes ?? plow ?? wreckingBall ?? blades)?.activeSeconds ??
          sting?.bonusSeconds ??
          0
      );
      this.renderer.spawnTruck(
        id,
        structuredClone(body),
        type,
        activeTicks,
        wreckingBall,
        blades
      );
    }
  }

  // AIDEV-NOTE: The DEV check must be in the function with the import. If it is not, the build keeps the chunk.
  private async loadDebugTools(): Promise<void> {
    if (!import.meta.env.DEV || this.online) return;
    const { DebugTools } = await import("@/debug/debug-tools");
    if (this.disposed) return;
    this.debugTools = new DebugTools(this.renderer, {
      groups: {
        truck: this.truckTunings.junkburner,
        thunderTruck: this.truckTunings.thunder,
        frostTruck: this.truckTunings.frost,
        mammothTruck: this.truckTunings.mammoth,
        hadesTruck: this.truckTunings.hades,
        nomadTruck: this.truckTunings.nomad,
        bullyTruck: this.truckTunings["v8-truck"],
        hornetTruck: this.truckTunings.hornet,
        demolisherTruck: this.truckTunings.demolisher,
        gladiatorTruck: this.truckTunings.gladiator,
        combat: this.combatTuning,
        traps: obstaclesData.traps,
        camera: this.cameraTuning,
        gamepad: this.gamepadTuning,
        touch: this.touchTuning,
        render: this.renderTuning,
        strikes: this.strikeTuning,
        pointers: this.pointerTuning,
        floor: this.scene.props.floor,
        engineSound: this.soundTuning.mix,
        impactSound: this.impactTuning,
        truckSounds: this.truckSoundsTuning,
        musicMix: musicTuning.mix,
        musicLevels: musicTuning.levels,
        musicIntensity: musicTuning.intensity,
        musicFades: musicTuning.fades,
        ai: this.aiTuning,
      },
      weather: this.weather,
      weatherName: useSetupStore.getState().weather,
      arenaId: this.plan.arenaId,
      arena: this.arena,
      onRespawn: () => {
        this.respawn().catch(console.error);
      },
      onTestCrash: () => {
        this.impactSound.hit(null, 60000, 0, useSoundStore.getState().muted);
      },
    });
  }

  private startSession(sim: Sim, bots: Bots): void {
    if (!this.online) return;
    const { client, match } = this.online;
    this.session = new RollbackSession(
      sim,
      bots,
      match.log,
      match.clock,
      match.slot,
      netData,
      ticks(netData.relay.matchSeconds),
      {
        readInput: (out) => {
          this.readInput();
          Object.assign(out, this.command);
        },
        onInput: (tick, command) => client.setCommand(tick, command),
        // These two change a lot on the screen, so they wait until they are certain.
        onEvent: (event, tick) => {
          if (event.t === "eliminated" || event.t === "pickup") return;
          this.react(event, tick);
        },
        onTick: (tick) => {
          this.updateSpectator(
            this.confirmedTrucks,
            this.confirmedEvents,
            tick
          );
          this.confirmedEvents.length = 0;
          this.showTick(tick);
        },
        onConfirmedEvent: (event, tick) => {
          this.count(event, tick);
          this.confirmedEvents.push(event);
          if (event.t === "eliminated")
            this.confirmedTrucks[event.e - 1].hp = 0;
          else if (event.t !== "pickup") return;
          if (!this.session?.behind) this.react(event, tick);
        },
        onEnd: (tick) => {
          this.stopAt(tick + ticks(matchData.resultsDelaySeconds));
        },
        onHash: (tick, hash) => client.setHash(tick, hash),
        beforeRollback: () => {
          this.renderer.smoothing?.capture(sim.curr.trucks);
        },
        afterRollback: () => {
          this.renderer.smoothing?.correct(sim.curr.trucks);
        },
        onReset: () => this.resetMatch(),
      }
    );
  }

  private stopAt(tick: number): void {
    this.stopTick = tick;
    this.session?.stopAt(tick);
  }

  /** Runs the online match until now. Returns the interpolation factor. */
  private advanceOnline(nowMs: number): number {
    const { online, session } = this;
    if (!online || !session || this.finished) return 1;
    if (online.resync) {
      online.resync = false;
      session.restart();
    }
    const alpha = session.update(nowMs, () => performance.now());
    const lastTick = online.match.log.tick;
    // The relay stopped before the results, for example at the time limit.
    if (online.ended && (this.stopTick === 0 || lastTick < this.stopTick)) {
      this.stopAt(lastTick);
    }
    online.client.setPresent(!document.hidden && !session.behind);
    this.showNotice(session.behind);
    if (session.finished) {
      this.finish();
      online.client.matchDone();
    }
    return alpha;
  }

  /** The state of the connection. The store gets it only when it changes. */
  private showNotice(behind: boolean): void {
    if (!this.online) return;
    const { log, slot } = this.online.match;
    const humans = log.rows.at(log.tick, log.rows.trucks);
    let notice = "";
    if (!useOnlineStore.getState().connected && !this.online.ended) {
      notice = "NO CONNECTION";
    } else if (behind) notice = "CATCHING UP";
    else if (
      log.tick > 0 &&
      (humans & (1 << slot)) === 0 &&
      this.confirmedTrucks[slot].hp > 0
    ) {
      notice = "BOT DRIVES";
    }
    if (notice === this.notice) return;
    this.notice = notice;
    useHudStore.setState({ notice });
  }

  private readInput(): void {
    this.keyboard.read(this.command);
    this.gamepad.addTo(this.command);
    readTouch(this.command, this.touchTuning);
  }

  private readonly step = (): void => {
    if (!this.sim || this.finished) return;
    this.readInput();
    this.command.tick = this.sim.curr.tick;
    if (!this.params.dummies) this.bots?.think(this.sim.curr, this.sim.events);
    this.sim.step(this.commands);
    const { events } = this.sim;
    const { tick, trucks } = this.sim.curr;
    this.updateSpectator(trucks, events, tick);
    for (const event of events) {
      this.count(event, tick);
      this.react(event, tick);
    }
    if (this.endTick === 0 && winnerOf(this.sim.curr) !== 0) {
      this.endTick = tick;
    }
    this.showTick(tick);
    if (
      this.endTick > 0 &&
      tick >= this.endTick + ticks(matchData.resultsDelaySeconds)
    ) {
      this.finish();
    }
  };

  private updateSpectator(
    trucks: Parameters<Spectator["update"]>[0],
    events: readonly Readonly<SimEvent>[],
    tick: number
  ): void {
    // The spectator needs a press, and an analog stick changes its value in each tick.
    const steer = Math.round(this.command.steer);
    if (this.spectator.update(trucks, events, steer, tick)) {
      this.renderer.follow(this.spectator.watchedId);
    }
  }

  /** The effects that have no event, and the HUD. Call it after each tick. */
  private showTick(tick: number): void {
    if (!this.sim) return;
    this.strike();
    this.plowEnds();
    this.ballWarning();
    this.barrelFuses();
    this.bladesEnd();
    if (tick % HUD_TICKS !== 0) return;
    const { trucks } = this.sim.curr;
    const { watchedId } = this.spectator;
    const watched = trucks[watchedId - 1];
    useHudStore.setState({
      hp: watched.hp,
      maxHp: watched.maxHp,
      banner: this.banner(tick),
      boost: watched.boostMeter,
      shield: Math.ceil(watched.shieldTicks * DT),
      speedBonus: Math.ceil(watched.speedTicks * DT),
      speed: Math.abs(watched.speed),
      power: this.powerText(watched),
      powerMeter: this.powerMeter(watched),
      flipped: watched.selfRightPhase === "lying",
      watching: watchedId === this.localId ? "" : this.nameOf(watchedId),
    });
    this.writeMap();
    this.updateMusic(trucks);
  }

  private nameOf(id: EntityId): string {
    return this.plan.names[id - 1];
  }

  /** The music follows the match, but it never changes the match. */
  private updateMusic(trucks: readonly Readonly<TruckState>[]): void {
    let alive = 0;
    for (const truck of trucks) if (truck.hp > 0) alive += 1;
    this.musicState.alive = alive;
    this.musicState.startCount = trucks.length;
    const local = trucks[this.localId - 1];
    this.musicState.health = local.hp / local.maxHp;
    this.music.update(this.musicState);
  }

  /** Changes the array of the map store in place, and then increases its version. */
  private writeMap(): void {
    if (!this.sim) return;
    const { trucks, barrels } = this.sim.curr;
    const map = useMapStore.getState();
    map.trucks.length = trucks.length * MAP_FIELDS;
    for (let i = 0; i < trucks.length; i++) {
      const t = trucks[i];
      const o = i * MAP_FIELDS;
      map.trucks[o] = t.pos.x;
      map.trucks[o + 1] = t.pos.z;
      map.trucks[o + 2] = t.hp > 0 ? 1 : 0;
      map.trucks[o + 3] = t.id === this.spectator.watchedId ? 1 : 0;
      forwardOf(t.rot, this.forward);
      map.trucks[o + 4] =
        Math.atan2(this.forward.z, this.forward.x) * DEG_PER_RAD;
      map.trucks[o + 5] = this.markers[i];
    }
    map.barrels.length = barrels.length * BARREL_FIELDS;
    for (let i = 0; i < barrels.length; i++) {
      const { pos, phase } = barrels[i];
      const o = i * BARREL_FIELDS;
      map.barrels[o] = pos.x;
      map.barrels[o + 1] = pos.z;
      map.barrels[o + 2] = phase === "gone" ? 0 : 1;
    }
    useMapStore.setState({ version: map.version + 1 });
  }

  /** The state of the power of the watched truck for the HUD. An empty text in the cooldown or if the type has no power. */
  private powerText(truck: Readonly<TruckState>): string {
    if (truck.frozenTicks > 0) return "FROZEN";
    if (truck.stunTicks > 0) return "STUN";
    const tuning = this.truckTunings[truck.type];
    if (!powerOf(tuning)) return "";
    if (truck.powerTicks > 0) return "POWER ON!";
    return truck.powerCooldownTicks > 0 ? "" : "POWER READY";
  }

  /** 0..1 for the power bar: the rest of the load or the active time, else the part of the cooldown that passed. */
  private powerMeter(truck: Readonly<TruckState>): number {
    const tuning = this.truckTunings[truck.type];
    if (!powerOf(tuning)) return -1;
    if (truck.powerTicks > 0) return 1;
    const full = ticks(cooldownOf(tuning));
    return full > 0 ? 1 - truck.powerCooldownTicks / full : 1;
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
    if (event.t === "powerHit") this.damage[event.a - 1] += event.dmg;
    if (event.t === "eliminated") {
      this.eliminatedTick[event.e - 1] = tick;
      if (event.by !== undefined) this.kos[event.by - 1] += 1;
    }
  }

  // AIDEV-NOTE: The place sorts by the tick of the elimination. A truck that is not eliminated has the best place.
  private finish(): void {
    if (!this.sim) return;
    this.finished = true;
    // The tick stops now, so a callout would stay on the screen.
    this.strikePaint.clear();
    const winner = winnerOf(this.sim.curr);
    const rows: ResultRow[] = this.sim.curr.trucks
      .map((truck, i) => ({
        id: truck.id,
        name: this.nameOf(truck.id),
        place: 0,
        kos: this.kos[i],
        crushes: this.crushes[i],
        damage: this.damage[i] + truck.fireDealt + truck.trapDealt,
      }))
      .sort(
        (a, b) =>
          (this.eliminatedTick[b.id - 1] || Infinity) -
            (this.eliminatedTick[a.id - 1] || Infinity) || a.id - b.id
      )
      .map((row, i) => ({ ...row, place: i + 1 }));
    useResultsStore.setState({
      winner: winner > 0 ? this.nameOf(winner) : "",
      playerWon: winner === this.localId,
      rows,
    });
    useScreenStore.getState().goTo("results");
  }

  /** The planar distance from the watched truck to `pos`, in m. */
  private watchedDistance(pos: Readonly<Vec3>): number {
    const watched = this.sim?.curr.trucks[this.spectator.watchedId - 1];
    return watched
      ? Math.hypot(pos.x - watched.pos.x, pos.z - watched.pos.z)
      : 0;
  }

  /**
   * Renders the power sounds that the match needs: the loop of the player, and the strike layer of each power.
   * AIDEV-NOTE: A render takes up to 50 ms. A restart with the same trucks renders nothing again.
   */
  private loadPowerSounds(trucks: readonly Readonly<TruckState>[]): void {
    // A new match must not play the end sounds of the previous one.
    this.wasLooping = false;
    this.wasCooling = false;
    const { context, input } = this.bus;
    for (const truck of trucks) {
      const tuning = this.truckTunings[truck.type];
      const power = powerOf(tuning);
      if (!power) continue;
      const recipe = POWER_SOUNDS[power].recipe(loopSecondsOf(tuning));
      if (truck.id === this.localId && this.playerLoop?.type !== truck.type) {
        this.playerLoop?.sound.dispose();
        const takes = { ...recipe.takes, strike: 0 };
        const sound = new PowerSound(context, input, { ...recipe, takes });
        this.playerLoop = { type: truck.type, sound };
      }
      if (
        (recipe.renderStrike ?? recipe.renderExtra ?? recipe.samples) &&
        !this.strikeSounds[power]
      ) {
        const takes = { ...recipe.takes, loop: 0 };
        this.strikeSounds[power] = new PowerSound(context, input, {
          ...recipe,
          takes,
        });
      }
    }
    this.burningSound?.dispose();
    this.burningSound = trucks.some((t) => this.truckTunings[t.type].ignite)
      ? new BurningSound(context, input, burningSoundData, trucks.length)
      : null;
  }

  private loadTrapSound(truckCount: number): void {
    const { context, input } = this.bus;
    const { pits = [], spikes = [], barrels = [] } = this.arena;
    this.trapSound?.dispose();
    this.trapSound =
      pits.length + spikes.length + barrels.length > 0
        ? new TrapSound(context, input, trapSoundData, pits, truckCount)
        : null;
  }

  /** The fire of the pits, and of the trucks that burn from a pit. */
  private updateTrapSound(
    trucks: readonly Readonly<TruckState>[],
    muted: boolean
  ): void {
    if (!this.trapSound) return;
    const silent = muted || this.finished;
    const watched = trucks[this.spectator.watchedId - 1].pos;
    this.trapSound.updatePits(watched.x, watched.z, silent);
    for (let i = 0; i < trucks.length; i++) {
      const { pitTicks, pos } = trucks[i];
      const burning = !silent && pitTicks > 0;
      this.trapSound.updateTruck(i, burning, this.watchedDistance(pos));
    }
  }

  /** The crackle of each burning truck, for the full time of its fire. */
  private updateBurning(
    trucks: readonly Readonly<TruckState>[],
    muted: boolean
  ): void {
    if (!this.burningSound) return;
    const silent = muted || this.finished;
    for (let i = 0; i < trucks.length; i++) {
      const { fireTicks, pos } = trucks[i];
      const burning = !silent && fireTicks > 0;
      this.burningSound.update(i, burning, this.watchedDistance(pos));
    }
  }

  /** The strike layer of a power. The normal crash of the strike comes from its `hit` event. */
  private powerStrike(
    event: Readonly<Extract<SimEvent, { t: "power" }>>,
    muted: boolean
  ): void {
    // The power event of Cryo comes at the start, and it has no layer. The layer of Wrecking Ball is at its hits.
    if (event.power === "cryo" || event.power === "wreckingBall") return;
    const sound = this.strikeSounds[event.power];
    const spec = POWER_SOUNDS[event.power];
    if (!sound) return;
    const distance = this.watchedDistance(event.pos);
    const own = event.e === this.localId;
    if (own && spec.strikeEndsLoop) this.playerLoop?.sound.stop();
    sound.strike(distance, muted);
    if (!own && distance > event.radius) return;
    const { duck } = spec;
    this.engineSound.duck(duck.db, duck.seconds);
  }

  /** The first chill punch of the player ends the Cryo loop. The power stays active, so the loop does not start again. */
  private cryoPunch(dmg: number): void {
    if (!this.playerLoop) return;
    const { cryo } = this.truckTunings[this.playerLoop.type];
    if (cryo && dmg >= cryo.minDamage) this.playerLoop.sound.stop();
  }

  /** Bully: a backfire when the active time of Plow ends. There is no event for it, so the power state shows it. */
  private plowEnds(): void {
    if (!this.sim || !this.strikeSounds.plow) return;
    const { prev, curr } = this.sim;
    for (let i = 0; i < curr.trucks.length; i++) {
      const { type, powerTicks, hp, pos } = curr.trucks[i];
      const plow = this.truckTunings[type].plow;
      const before = prev.trucks[i].powerTicks;
      if (!plow || hp === 0 || powerTicks > 0 || before === 0) continue;
      // A stop in the warning has no backfire.
      if (before > ticks(plow.activeSeconds)) continue;
      const { muted } = useSoundStore.getState();
      this.strikeSounds.plow.extra(this.watchedDistance(pos), muted);
    }
  }

  /** Gladiator: the blades go in. There is no event for it, so the power state shows it. */
  private bladesEnd(): void {
    if (!this.sim || !this.strikeSounds.blades) return;
    const { prev, curr } = this.sim;
    for (let i = 0; i < curr.trucks.length; i++) {
      const { type, powerTicks, hp, pos } = curr.trucks[i];
      if (!this.truckTunings[type].blades || hp === 0) continue;
      if (powerTicks > 0 || prev.trucks[i].powerTicks === 0) continue;
      const { muted } = useSoundStore.getState();
      this.strikeSounds.blades.end(this.watchedDistance(pos), muted);
    }
  }

  /** Demolisher: the motor of the crane at the press. There is no event for it, so the power state shows it. */
  private ballWarning(): void {
    if (!this.sim || !this.strikeSounds.wreckingBall) return;
    const { prev, curr } = this.sim;
    for (let i = 0; i < curr.trucks.length; i++) {
      const { type, powerTicks, pos } = curr.trucks[i];
      if (!this.truckTunings[type].wreckingBall) continue;
      if (powerTicks === 0 || prev.trucks[i].powerTicks > 0) continue;
      const { muted } = useSoundStore.getState();
      this.strikeSounds.wreckingBall.extra(this.watchedDistance(pos), muted);
    }
  }

  /** There is no event for the start of a fuse, so the barrel state shows it. */
  private barrelFuses(): void {
    if (!this.sim || !this.trapSound) return;
    const { prev, curr } = this.sim;
    for (let i = 0; i < curr.barrels.length; i++) {
      const { phase, pos } = curr.barrels[i];
      if (phase !== "lit" || prev.barrels[i].phase === "lit") continue;
      const { muted } = useSoundStore.getState();
      this.trapSound.lit(this.watchedDistance(pos), muted);
    }
  }

  /** A barrel explodes. The picture shakes more when the player is nearer. */
  private explosion(
    { pos }: Readonly<Extract<SimEvent, { t: "explosion" }>>,
    muted: boolean,
    tick: number
  ): void {
    const distance = this.watchedDistance(pos);
    this.renderer.explosion(pos, tick);
    this.truckSounds.destroyed(distance, muted);
    this.music.hit(distance);
    const near = 1 - distance / this.cameraTuning.explosionShakeMeters;
    if (near > 0) this.impact(near);
  }

  /** The shake of the picture and of the gamepad. `strength` is 0..1. */
  private impact(strength: number): void {
    this.renderer.impact(strength);
    this.gamepad.rumble(strength, this.nowMs);
  }

  /** The ball of Demolisher hits a truck. It has the effects of a large hit. */
  private ballHit(
    { a, b, dmg, pos }: Readonly<Extract<SimEvent, { t: "powerHit" }>>,
    muted: boolean,
    tick: number
  ): void {
    const { largeHitDamage, hitstopSeconds } = this.cameraTuning;
    this.renderer.ballHit(a, b, pos, Math.max(dmg, largeHitDamage), tick);
    this.strikeSounds.wreckingBall?.strike(this.watchedDistance(pos), muted);
    if (a !== this.localId && b !== this.localId) return;
    const { duck } = POWER_SOUNDS.wreckingBall;
    this.engineSound.duck(duck.db, duck.seconds);
    this.impact(0.2);
    this.hitstopUntilMs = this.nowMs + hitstopSeconds * 1000;
  }

  /** The push of Nomad has the shake and the hitstop of a large hit, when the player makes it or is in its radius. */
  private spikesPush({
    e,
    pos,
    radius,
  }: Readonly<Extract<SimEvent, { t: "power" }>>): void {
    if (e !== this.localId && this.watchedDistance(pos) > radius) return;
    this.impact(1);
    this.hitstopUntilMs = this.nowMs + this.cameraTuning.hitstopSeconds * 1000;
  }

  /** A hit on the spikes of Nomad has a crunch over the crash. */
  private spikesHit(target: EntityId, distance: number, muted: boolean): void {
    const truck = this.sim?.curr.trucks.find((t) => t.id === target);
    if (!truck || truck.powerTicks === 0) return;
    const { spikes } = this.truckTunings[truck.type];
    if (!spikes || truck.powerTicks > ticks(spikes.activeSeconds)) return;
    this.strikeSounds.spikes?.extra(distance, muted);
  }

  /** Frost: the first ram on a truck that it froze breaks the ice. There is no event for it, so the state before the tick shows it. */
  private shatter(
    { a, b, dmg, pos }: Readonly<Extract<SimEvent, { t: "hit" }>>,
    distance: number,
    muted: boolean,
    tick: number
  ): void {
    if (!this.sim) return;
    const { cryo } = this.truckTunings[this.sim.curr.trucks[a - 1].type];
    if (!breaksIce(cryo, a, this.sim.prev.trucks[b - 1], dmg)) return;
    this.renderer.shatter(a, pos, tick);
    this.strikeSounds.cryo?.extra(distance, muted);
    if (a !== this.localId && b !== this.localId) return;
    const { duck } = POWER_SOUNDS.cryo;
    this.engineSound.duck(duck.db, duck.seconds);
  }

  /** Effects and sounds. Only presentation: nothing here changes the sim. */
  private react(event: Readonly<SimEvent>, tick: number): void {
    const { muted } = useSoundStore.getState();
    if (event.t === "landed" && event.e === this.localId) {
      this.truckSounds.land(event.fallSpeed, muted);
      const { minFallSpeed, fullFallSpeed } = this.gamepadTuning.vibration;
      this.gamepad.rumble(
        (event.fallSpeed - minFallSpeed) / (fullFallSpeed - minFallSpeed),
        this.nowMs
      );
    }
    if (event.t === "pickup") this.renderer.pickup(event.e, event.kind, tick);
    if (event.t === "power") {
      const { e, power, pos, radius } = event;
      this.renderer.power(e, power, pos, radius, tick);
      this.powerStrike(event, muted);
      if (power === "spikes") this.spikesPush(event);
    }
    if (event.t === "eliminated") {
      const pos = this.sim?.curr.trucks.find((t) => t.id === event.e)?.pos;
      if (pos) this.truckSounds.destroyed(this.watchedDistance(pos), muted);
    }
    if (event.t === "wallHit") {
      if (event.e === this.localId) this.truckSounds.contact(event.impulse);
      const distance = this.watchedDistance(event.pos);
      this.impactSound.wallHit(-1 - event.e, event.impulse, distance, muted);
      // Only the crusher gives a truck this much damage without another truck.
      if (event.dmg >= this.cameraTuning.largeHitDamage) {
        this.renderer.hit(event.pos, event.dmg, tick);
        if (event.e === this.localId) this.impact(1);
      }
    }
    if (event.t === "explosion") this.explosion(event, muted, tick);
    // The `explosion` event has the effects of the barrels.
    if (event.t === "trapHit" && event.trap !== "barrel") {
      // The crash sound of the spikes comes from the `wallHit` event of the same contact.
      const distance = this.watchedDistance(event.pos);
      this.trapSound?.hit(event.trap, distance, muted);
      if (event.trap === "spikes") {
        this.renderer.hit(event.pos, event.dmg, tick);
        if (event.e === this.localId) this.impact(1);
      }
    }
    if (event.t === "powerHit") {
      // A cut is small, so it has no shake and no hitstop.
      if (event.power === "blades") {
        this.renderer.bladeCut(event.a, event.b, event.pos, tick);
        const distance = this.watchedDistance(event.pos);
        this.strikeSounds.blades?.extra(distance, muted);
      } else this.ballHit(event, muted, tick);
    }
    if (event.t !== "hit") return;
    this.renderer.hit(event.pos, event.dmg, tick);
    this.renderer.truckHit(event.a, event.b, event.pos, tick);
    // AIDEV-NOTE: The sim can send one hit for each truck of a pair, so the key is the same for both orders.
    const pair = Math.min(event.a, event.b) * 1024 + Math.max(event.a, event.b);
    const distance = this.watchedDistance(event.pos);
    this.impactSound.hit(pair, event.impulse, distance, muted);
    this.music.hit(distance);
    this.spikesHit(event.b, distance, muted);
    if (!event.crush) this.shatter(event, distance, muted, tick);
    if (event.a === this.localId) this.cryoPunch(event.dmg);
    const { largeHitDamage, hitstopSeconds } = this.cameraTuning;
    const player = event.a === this.localId || event.b === this.localId;
    if (player) {
      this.truckSounds.contact(event.impulse);
      const { fullHitDamage } = this.gamepadTuning.vibration;
      this.gamepad.rumble(
        event.crush ? 1 : event.dmg / fullHitDamage,
        this.nowMs
      );
    }
    if (!player || (event.dmg < largeHitDamage && !event.crush)) return;
    this.renderer.impact(Math.min(1, event.dmg / (largeHitDamage * 2.5)));
    this.hitstopUntilMs = this.nowMs + hitstopSeconds * 1000;
  }

  /** The callout, the shake and the hitstop of a strike of the player. They are only presentation. */
  private strike(): void {
    if (!this.sim || !this.strikes) return;
    const { prev, curr, events } = this.sim;
    const strike = this.strikes.update(prev, curr, events);
    if (!strike) return;
    const { id, stars } = strike;
    this.strikePaint.show(this.strikeTuning.strikes[id], stars, curr.tick);
    // A cut is small and occurs often, so it has no shake and no hitstop (D093).
    const { blades } = this.truckTunings[curr.trucks[this.localId - 1].type];
    if (id === "powerHit" && blades) return;
    const { shakePx, hitStopFrames } = this.strikeTuning.callout[stars];
    this.renderer.shake(shakePx);
    // The hit itself can have a longer hitstop. Then that one stays.
    this.hitstopUntilMs = Math.max(
      this.hitstopUntilMs,
      this.nowMs + hitStopFrames * DT * 1000
    );
  }

  private wasLooping = false;
  private wasCooling = false;

  private readonly frame = (nowMs: number): void => {
    this.frameId = requestAnimationFrame(this.frame);
    if (!this.sim) return;

    this.nowMs = nowMs;
    // AIDEV-NOTE: A pause makes no sim step, so it cannot change the match. The drawing continues for a resize.
    const { paused } = usePauseStore.getState();
    const still = paused && !this.online;
    const deltaSeconds = still
      ? 0
      : (nowMs - (this.lastFrameMs ?? nowMs)) / 1000;
    this.lastFrameMs = nowMs;
    if (!paused) this.gamepad.poll();
    let alpha: number;
    if (this.online) alpha = this.advanceOnline(nowMs);
    else if (paused) alpha = this.clock.hold();
    else alpha = this.clock.advance(nowMs, this.step);
    this.debugTools?.update(this.sim);
    const prevTruck = this.sim.prev.trucks[this.localId - 1];
    const truck = this.sim.curr.trucks[this.localId - 1];
    const { muted } = useSoundStore.getState();
    const silent = muted || truck.hp === 0;
    this.engineSound.update(prevTruck, truck, this.command.throttle, silent);
    this.truckSounds.update(
      truck,
      this.command.throttle,
      this.command.handbrake,
      this.engineSound.rpmShare,
      muted
    );
    const tuning = this.truckTunings[truck.type];
    const looping = isLooping(tuning, truck.powerTicks);
    this.playerLoop?.sound.update(looping, silent);
    // The charge of Full Send ended, but there was no launch.
    if (this.wasLooping && truck.powerTicks === 0 && tuning.fullSend) {
      this.playerLoop?.sound.playOnce("stopped", silent);
    }
    const cooling = truck.powerCooldownTicks > 0;
    if (this.wasCooling && !cooling) {
      this.playerLoop?.sound.playOnce("ready", silent);
    }
    this.wasLooping = looping;
    this.wasCooling = cooling;
    this.updateBurning(this.sim.curr.trucks, muted);
    this.updateTrapSound(this.sim.curr.trucks, muted);
    // AIDEV-NOTE: The hitstop stops only the picture. The sim continues, and the next picture jumps to it.
    if (nowMs < this.hitstopUntilMs) return;
    this.debugTools?.beginDraw();
    this.renderer.draw(this.sim.prev, this.sim.curr, alpha, deltaSeconds);
    this.truckNames.draw(this.renderer.placeOfHpBar);
    this.pointers.draw(
      this.sim.curr.trucks,
      this.markers,
      this.spectator.watchedId,
      this.renderer.placeOf
    );
    this.strikePaint.draw(this.sim.curr.tick);
    this.debugTools?.endDraw();
  };
}
