import junkyard from "@/data/arenas/junkyard.json";
import cameraData from "@/data/camera.json";
import garageData from "@/data/garage.json";
import renderData from "@/data/render.json";
import { Renderer } from "@/render/renderer";
import { createWeather, DEFAULT_WEATHER } from "@/render/weather";
import { type ArenaData } from "@/sim/arena";
import { DT } from "@/sim/constants";
import { createTrails, powerOf } from "@/sim/powers/update-powers";
import { type PadState, type SimState } from "@/sim/types";
import { createTruckState, type TruckTuning } from "@/sim/vehicle/truck";
import { useSetupStore } from "@/ui/stores/setup-store";

import { TRUCK_TYPES } from "./truck-types";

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
  private readonly arena: ArenaData = structuredClone(junkyard);
  private readonly renderer: Renderer;
  private readonly prev: SimState;
  private readonly curr: SimState;
  private type = "";
  private frameId = 0;
  private startMs: number | null = null;
  /** The number of the last power demo. */
  private demo = -1;
  private readonly unsubscribe: () => void;

  constructor(container: HTMLElement) {
    const { viewHeight } = garageData;
    this.renderer = new Renderer(
      container,
      this.arena,
      { ...cameraData, viewHeight, fastViewHeight: viewHeight },
      { ...structuredClone(renderData), ...createWeather(DEFAULT_WEATHER) }
    );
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
    });
    this.prev = state();
    this.curr = state();
    this.show(useSetupStore.getState().truckType);
    this.unsubscribe = useSetupStore.subscribe((setup) =>
      this.show(setup.truckType)
    );
    this.frameId = requestAnimationFrame(this.frame);
  }

  dispose(): void {
    cancelAnimationFrame(this.frameId);
    this.unsubscribe();
    this.renderer.dispose();
  }

  private show(type: string): void {
    if (type === this.type) return;
    this.type = type;
    this.demo = -1;
    const tuning = TRUCK_TYPES[type] ?? TRUCK_TYPES.default;
    const [spawn] = this.arena.spawns;
    const point = { ...spawn, y: restY(tuning) };
    for (const state of [this.prev, this.curr]) {
      const truck = createTruckState(TRUCK_ID, { type, tuning, point });
      for (const wheel of truck.wheels) wheel.contact = true;
      state.trucks = [truck];
    }
    this.renderer.spawnTruck(TRUCK_ID, structuredClone(tuning.body), type);
  }

  private readonly frame = (nowMs: number): void => {
    this.frameId = requestAnimationFrame(this.frame);
    this.startMs ??= nowMs;
    const seconds = (nowMs - this.startMs) / 1000;
    const half = (seconds * garageData.turnRadPerSecond) / 2;
    const tick = Math.floor(seconds / DT) + 1;
    for (const state of [this.prev, this.curr]) {
      state.tick = tick;
      const { rot } = state.trucks[0];
      rot.x = 0;
      rot.y = Math.sin(half);
      rot.z = 0;
      rot.w = Math.cos(half);
    }
    this.showPower(seconds, tick);
    this.renderer.draw(this.prev, this.curr, 1, 1 / 60);
  };

  /**
   * Each `demoSeconds`, the truck shows its power: the load ring, the trail around the truck, and then the release.
   */
  private showPower(seconds: number, tick: number): void {
    const tuning = TRUCK_TYPES[this.type] ?? TRUCK_TYPES.default;
    const power = powerOf(tuning);
    if (!power) return;
    const {
      demoSeconds,
      loadSeconds,
      trailSegments,
      trailRadius,
      trailSpacing,
    } = garageData.demo;
    const yaw = seconds * garageData.turnRadPerSecond;
    const phase = seconds % demoSeconds;
    const loaded = phase < loadSeconds;
    const trail = power === "cryo" || power === "toxic";
    const truck = this.curr.trucks[0];
    for (const state of [this.prev, this.curr]) {
      state.trucks[0].powerTicks = loaded ? 1 : 0;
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
    const demo = Math.floor(seconds / demoSeconds);
    if (loaded || demo === this.demo) return;
    this.demo = demo;
    const radius = tuning.thunder?.radius ?? tuning.emp?.radius ?? 0;
    this.renderer.power(power, truck.pos, radius, tick);
  }
}
