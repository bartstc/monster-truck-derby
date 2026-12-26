import cameraData from "@/data/camera.json";
import garageData from "@/data/garage.json";
import keyBindings from "@/data/key-bindings.json";
import renderData from "@/data/render.json";
import { type CameraTuning } from "@/render/follow-camera";
import { Renderer } from "@/render/renderer";
import { TitlePaint } from "@/render/title-paint";
import {
  applyWeather,
  createWeather,
  type WeatherTuning,
} from "@/render/weather";
import { type ArenaData } from "@/sim/arena";
import { DT } from "@/sim/constants";
import { createBarrelStates } from "@/sim/obstacles/barrels";
import { createMovableStates } from "@/sim/obstacles/movables";
import {
  activeSecondsOf,
  createTrails,
  powerOf,
} from "@/sim/powers/update-powers";
import { type PadState, type SimState } from "@/sim/types";
import { createTruckState, type TruckTuning } from "@/sim/vehicle/truck";
import { useGarageStore } from "@/ui/stores/garage-store";
import { useSetupStore } from "@/ui/stores/setup-store";
import { DESKTOP_QUERY } from "@/ui/use-media-query";

import { createArenaScene } from "./arenas";
import type { PowerSoundBench } from "./power-sound-bench";
import { getMusic } from "./session-music";
import { TestDrive } from "./test-drive";
import { TRUCK_TYPES } from "./truck-types";
import type { TruckVoiceBench } from "./truck-voice-bench";
import { TwoFingerTurn } from "./two-finger-turn";

/** The demo of Full Send: the time of the overspeed, and the time in which the power is ready. */
const OVERSPEED_SECONDS = 0.75;
const READY_SECONDS = 0.8;

const TRUCK_ID = 1;

/** The height of the chassis center when the wheels touch the floor at their rest length. */
const restY = ({ body, suspension }: TruckTuning): number =>
  body.wheelRadius + suspension.restLength - body.wheelY;

/**
 * The menu background: the selected truck turns on its spawn point in the arena. No sim runs. The garage writes a
 * state for the renderer in each frame.
 */
// AIDEV-NOTE: Only presentation. The state is not a sim state, so `Math.sin` is correct here.
export class Garage {
  private readonly arena: ArenaData;
  private readonly renderer: Renderer;
  private readonly camera: CameraTuning = {
    ...cameraData,
    viewHeight: garageData.viewHeight,
    fastViewHeight: garageData.viewHeight,
  };
  private readonly weather: WeatherTuning;
  private readonly title: TitlePaint;
  private readonly prev: SimState;
  private readonly curr: SimState;
  private type = "";
  private frameId = 0;
  private startMs: number | null = null;
  /** The number of the last power demo. */
  private demo = -1;
  /** The demos count from this time, in s. */
  private demoStart = 0;
  /** The test of the truck with the keys. `null` while the truck turns and shows its power by itself. */
  private testDrive: TestDrive | null = null;
  /** The time of the last start of the power in the test, in s. */
  private powerStart = -Infinity;
  private readonly desktop = window.matchMedia(DESKTOP_QUERY);
  private readonly unsubscribe: () => void;
  private readonly unsubscribeTest: () => void;
  /** The heading of the truck in rad. It turns by itself, and the right mouse button or two fingers turn it. */
  private yaw = 0;
  /** The place of the release. */
  private readonly pos = { x: 0, y: 0, z: 0 };
  private lastSeconds = 0;
  /** The last x of the pointer in a drag, or `null` without a drag. */
  private dragX: number | null = null;
  /** True when the pointer moved in the current drag. A right click without a move stops or starts the turn. */
  private dragMoved = false;
  private spinning = true;
  private readonly fingers = new TwoFingerTurn(
    garageData.dragRadPerPixel,
    (rad) => (this.yaw += rad)
  );
  /** The listening lab of the power sounds (dev only). */
  private bench: PowerSoundBench | null = null;
  /** The listening lab of the engine and the nitro of each truck (dev only). */
  private voiceBench: TruckVoiceBench | null = null;
  private disposed = false;

  constructor(container: HTMLElement, arenaId: string) {
    const scene = createArenaScene(arenaId);
    this.arena = scene.arena;
    const setup = useSetupStore.getState();
    this.weather = createWeather(setup.weather, arenaId);
    this.renderer = new Renderer(container, scene, this.camera, {
      ...structuredClone(renderData),
      ...this.weather,
    });
    // After the renderer, because this canvas must be above the scene.
    this.title = new TitlePaint(container, scene.palette.ramps);
    // The pads are empty, so the garage shows no powerup.
    const pads: PadState[] = this.arena.pads.map(() => ({
      kind: "boost",
      respawnTicks: 1,
    }));
    const state = (): SimState => ({
      tick: 0,
      rng: { seed: 0 },
      trucks: [],
      pads: structuredClone(pads),
      trails: createTrails(),
      movables: createMovableStates(this.arena),
      barrels: createBarrelStates(this.arena, 0),
    });
    this.prev = state();
    this.curr = state();
    this.show(setup.truckType);
    this.unsubscribe = useSetupStore.subscribe(({ truckType, weather }) => {
      this.show(truckType);
      applyWeather(this.weather, weather, arenaId);
    });
    this.placeTruck();
    this.desktop.addEventListener("change", this.placeTruck);
    this.unsubscribeTest = useGarageStore.subscribe(({ testing }) => {
      this.setTesting(testing);
      this.placeTruck();
    });
    // The capture phase, because lil-gui stops the key events when its panel has the focus.
    window.addEventListener("keydown", this.onKeyDown, true);
    window.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("contextmenu", this.onContextMenu);
    this.frameId = requestAnimationFrame(this.frame);
    this.loadBench();
    // AIDEV-NOTE: `dispose()` does not stop the music. A new arena makes a new garage, and the track continues.
    getMusic().startMenu().catch(console.error);
  }

  dispose(): void {
    this.disposed = true;
    this.bench?.dispose();
    this.voiceBench?.dispose();
    this.fingers.dispose();
    useGarageStore.getState().setTesting(false);
    this.unsubscribeTest();
    this.desktop.removeEventListener("change", this.placeTruck);
    window.removeEventListener("keydown", this.onKeyDown, true);
    cancelAnimationFrame(this.frameId);
    window.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("contextmenu", this.onContextMenu);
    this.unsubscribe();
    this.title.dispose();
    this.renderer.dispose();
  }

  private loadBench(): void {
    if (!import.meta.env.DEV) return;
    import("./power-sound-bench")
      .then(({ PowerSoundBench }) => {
        if (!this.disposed) this.bench = new PowerSoundBench();
      })
      .catch(console.error);
    import("./truck-voice-bench")
      .then(({ TruckVoiceBench }) => {
        if (!this.disposed) this.voiceBench = new TruckVoiceBench();
      })
      .catch(console.error);
  }

  private readonly onKeyDown = ({ code }: KeyboardEvent): void => {
    if (!keyBindings.pause.includes(code)) return;
    const { setTesting, setPage } = useGarageStore.getState();
    if (this.testDrive) setTesting(false);
    else setPage(null);
  };

  /** The title screen has the truck in the center. The menu needs the right side and the bottom. */
  private readonly placeTruck = (): void => {
    const { entered, page, testing } = useGarageStore.getState();
    const { matches: desktop } = this.desktop;
    const menuLeft = desktop
      ? garageData.desktopTruckLeftPixels
      : garageData.truckLeftPixels;
    const menuUp = desktop
      ? garageData.desktopTruckUpPixels
      : garageData.truckUpPixels;
    const viewHeight = desktop
      ? garageData.desktopViewHeight
      : garageData.viewHeight;
    this.camera.viewHeight = viewHeight;
    this.camera.fastViewHeight = viewHeight;
    this.camera.truckLeftPixels = entered ? menuLeft : 0;
    this.camera.truckUpPixels = entered ? menuUp : 0;
    // An open page uses the place of the title.
    this.title.show(desktop && page === null && !testing);
  };

  private setTesting(testing: boolean): void {
    if (testing === (this.testDrive !== null)) return;
    this.testDrive?.dispose();
    this.testDrive = testing ? new TestDrive(this.type) : null;
    this.powerStart = -Infinity;
    // After the test, the automatic demo starts from its first moment.
    this.demoStart = this.lastSeconds;
    this.demo = -1;
    for (const { trucks } of [this.prev, this.curr]) {
      trucks[0].boostActive = false;
      trucks[0].brakeLights = false;
    }
  }

  private show(type: string): void {
    if (type === this.type) return;
    this.type = type;
    this.demo = -1;
    if (this.testDrive) {
      this.testDrive.dispose();
      this.testDrive = new TestDrive(type);
      this.powerStart = -Infinity;
    }
    const tuning = TRUCK_TYPES[type] ?? TRUCK_TYPES.junkburner;
    const [spawn] = this.arena.spawns;
    const point = { ...spawn, y: restY(tuning) };
    for (const state of [this.prev, this.curr]) {
      const truck = createTruckState(TRUCK_ID, { type, tuning, point });
      for (const wheel of truck.wheels) wheel.contact = true;
      state.trucks = [truck];
    }
    this.renderer.spawnTruck(
      TRUCK_ID,
      structuredClone(tuning.body),
      type,
      Math.round(
        (tuning.ignite?.activeSeconds ??
          tuning.stampede?.loadSeconds ??
          tuning.fullSend?.launchSeconds ??
          (tuning.spikes ?? tuning.plow ?? tuning.wreckingBall ?? tuning.blades)
            ?.activeSeconds ??
          tuning.sting?.bonusSeconds ??
          0) / DT
      ),
      tuning.wreckingBall,
      tuning.blades
    );
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 2) return;
    this.dragX = event.clientX;
    this.dragMoved = false;
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (this.dragX === null) return;
    if (event.clientX === this.dragX) return;
    this.dragMoved = true;
    this.yaw += (event.clientX - this.dragX) * garageData.dragRadPerPixel;
    this.dragX = event.clientX;
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (event.button !== 2 || this.dragX === null) return;
    if (!this.dragMoved) this.spinning = !this.spinning;
    this.dragX = null;
  };

  /** The right mouse button turns the truck, so the browser menu does not open. */
  private readonly onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  private readonly frame = (nowMs: number): void => {
    this.frameId = requestAnimationFrame(this.frame);
    this.startMs ??= nowMs;
    const seconds = (nowMs - this.startMs) / 1000;
    // The truck stops its own turn while the player turns it.
    const deltaSeconds = seconds - this.lastSeconds;
    const held = this.dragX !== null || this.fingers.active;
    if (this.spinning && !held && !this.testDrive) {
      this.yaw += deltaSeconds * garageData.turnRadPerSecond;
    }
    this.lastSeconds = seconds;
    const half = this.yaw / 2;
    const tick = Math.floor(seconds / DT) + 1;
    for (const state of [this.prev, this.curr]) {
      state.tick = tick;
      const { rot } = state.trucks[0];
      rot.x = 0;
      rot.y = Math.sin(half);
      rot.z = 0;
      rot.w = Math.cos(half);
    }
    const [prevTruck] = this.prev.trucks;
    const [truck] = this.curr.trucks;
    if (this.testDrive?.drive(prevTruck, truck, deltaSeconds)) {
      this.powerStart = seconds;
      this.demo = -1;
    }
    this.showPower(seconds, tick);
    this.testDrive?.play(prevTruck, truck);
    this.bench?.update(this.type, prevTruck, truck);
    this.voiceBench?.update(this.type);
    this.renderer.draw(this.prev, this.curr, 1, 1 / 60);
  };

  /**
   * Each `demoSeconds`, the truck shows its power: the load ring, the trail around the truck, and then the release.
   * In the test, it shows the power one time after each start, for the real time of the power.
   */
  private showPower(seconds: number, tick: number): void {
    const tuning = TRUCK_TYPES[this.type] ?? TRUCK_TYPES.junkburner;
    const power = powerOf(tuning);
    if (!power) return;
    const {
      demoSeconds: baseSeconds,
      loadSeconds: baseLoad,
      trailSegments,
      trailRadius,
      trailSpacing,
    } = garageData.demo;
    const { yaw } = this;
    // These powers have steps in their look, so they run for their real time.
    const { fullSend, sting } = tuning;
    const warned =
      tuning.spikes ?? tuning.plow ?? tuning.wreckingBall ?? tuning.blades;
    const real =
      tuning.ignite ?? tuning.stampede ?? fullSend ?? warned ?? sting;
    const loadSeconds =
      real || this.testDrive ? activeSecondsOf(tuning) : baseLoad;
    const demoSeconds = baseSeconds - baseLoad + loadSeconds;
    const demoTime = seconds - this.demoStart;
    const phase = this.testDrive
      ? seconds - this.powerStart
      : demoTime % demoSeconds;
    const loaded = phase < loadSeconds;
    const trail = power === "cryo";
    const truck = this.curr.trucks[0];
    // Full Send has its launch before the end, then the overspeed, and a cooldown until shortly before the next charge.
    // Plow, Wrecking Ball and Blades have their event after the warning. Hidden Spikes has no warning, so its event is at the start.
    const releaseSeconds =
      (sting ? 0 : fullSend?.chargeSeconds) ??
      warned?.telegraphSeconds ??
      loadSeconds;
    const released = phase >= releaseSeconds;
    for (const state of [this.prev, this.curr]) {
      state.trucks[0].powerTicks = loaded
        ? Math.ceil((loadSeconds - phase) / DT)
        : 0;
      if (fullSend) {
        const overspeed = released && phase < loadSeconds + OVERSPEED_SECONDS;
        state.trucks[0].launchZ = overspeed ? 1 : 0;
        state.trucks[0].powerCooldownTicks =
          released && phase < demoSeconds - READY_SECONDS ? 1 : 0;
      }
      for (let i = 0; i < state.trails.length; i++) {
        const segment = state.trails[i];
        const on = trail && loaded && i < trailSegments;
        // A line behind the turning truck. The yaw is twice the half angle of the quaternion.
        const back = trailRadius + i * trailSpacing;
        segment.power = power;
        segment.owner = 0;
        segment.x = truck.pos.x - Math.sin(yaw) * back;
        segment.z = truck.pos.z - Math.cos(yaw) * back;
        segment.ticks = on ? 999 : 0;
      }
    }
    const demo = this.testDrive ? 0 : Math.floor(demoTime / demoSeconds);
    if (!released || phase === Infinity || demo === this.demo) return;
    this.demo = demo;
    // Ignite has no release: its ring is at the target of a punch.
    if (tuning.ignite) return;
    const radius =
      tuning.thunder?.radius ??
      tuning.stampede?.radius ??
      tuning.spikes?.pushRadius ??
      0;
    const { pos } = this;
    pos.x = truck.pos.x;
    pos.y = truck.pos.y;
    pos.z = truck.pos.z;
    this.renderer.power(TRUCK_ID, power, pos, radius, tick);
    this.testDrive?.release();
  }
}
