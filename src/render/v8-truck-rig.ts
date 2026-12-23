import { type Material, Mesh, Object3D } from "three";

import { EFFECT_LAYER, TRUCK_ORDER } from "./layers";
import { type BodySize } from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";
import {
  createV8EngineGeometry,
  createV8GlowGeometry,
} from "./v8-truck-geometry";

/** One art pixel in meters. */
const SHAKE = 0.06;
const IDLE_SHAKE_TICKS = 5;
const HOT_SHAKE_TICKS = 2;
/** The whole body rocks a little with the engine. */
const ROCK_RAD = 0.012;
const TICKS_PER_ROCK = 16;
/** The rear sits low in the power. A negative value lifts the front. */
const SQUAT_RAD = -0.045;
const SQUAT_TICKS = 8;
/** The pipes fire one after another. */
const TICKS_PER_PIPE = 4;
const WARNING_FLAME = 0.4;
const PIPE_FLAME = 0.75;
const TICKS_PER_GLOW = 6;

/**
 * The engine, the fire order of the pipes and the movement of the Bully body. It reads only the truck state.
 * AIDEV-NOTE: Only visual. The pitch and the roll must never go to the sim.
 */
export class V8TruckRig {
  readonly object = new Object3D();
  /** The parts with the paint of the truck. */
  readonly painted: Mesh[];
  /** The warning before Plow, and its active time. */
  charging = false;
  active = false;
  /** True only in the frame where Plow ends. */
  ended = false;
  pitch = 0;
  roll = 0;

  private readonly hazard: Mesh;
  private readonly volt: Mesh;
  private squat = 0;

  /** `jets` are the flames of the pipes in pairs, from the front to the rear. */
  constructor(
    size: BodySize,
    ramps: Ramps,
    atlas: PaintAtlas,
    material: Material,
    glowMaterial: Material,
    private readonly flames: Object3D,
    private readonly jets: readonly Object3D[],
    private readonly activeTicks: number
  ) {
    const engine = new Mesh(
      createV8EngineGeometry(size, ramps, atlas),
      material
    );
    engine.castShadow = true;
    engine.receiveShadow = true;
    engine.renderOrder = TRUCK_ORDER;
    const glow = (color: string): Mesh => {
      const mesh = new Mesh(
        createV8GlowGeometry(size, atlas, color),
        glowMaterial
      );
      mesh.layers.set(EFFECT_LAYER);
      mesh.visible = false;
      engine.add(mesh);
      return mesh;
    };
    this.hazard = glow(ramps.hazard[1]);
    this.volt = glow(ramps.volt[1]);
    this.painted = [engine];
    this.object.add(engine);
  }

  /** Runs after the lights of the view, because it changes the flames of the pipes. */
  update(powerTicks: number, wreck: boolean, tick: number): void {
    const { jets, flames, painted } = this;
    const charging = !wreck && powerTicks > this.activeTicks;
    const active = !wreck && powerTicks > 0 && !charging;
    this.ended = this.active && !active && !wreck;
    this.charging = charging;
    this.active = active;

    const hot = charging || active;
    const shakeTicks = hot ? HOT_SHAKE_TICKS : IDLE_SHAKE_TICKS;
    const up = Math.floor(tick / shakeTicks) % 2 === 0;
    painted[0].position.set(!wreck && hot && up ? SHAKE : 0, 0, 0);
    if (!wreck && up) painted[0].position.y = SHAKE;
    this.roll = wreck
      ? 0
      : Math.sin((tick / TICKS_PER_ROCK) * Math.PI * 2) * ROCK_RAD;
    this.squat = Math.max(
      0,
      Math.min(1, this.squat + (active ? 1 : -1) / SQUAT_TICKS)
    );
    this.pitch = wreck ? 0 : SQUAT_RAD * this.squat;

    const bright = Math.floor(tick / TICKS_PER_GLOW) % 2 === 0;
    this.volt.visible = active && bright;
    this.hazard.visible = (active || charging) && !this.volt.visible;

    const pipe = Math.floor(tick / TICKS_PER_PIPE) % (jets.length / 2);
    if (hot) flames.visible = true;
    for (let i = 0; i < jets.length; i++) {
      jets[i].visible = !active || i >> 1 === pipe;
      if (hot) jets[i].scale.z = active ? PIPE_FLAME : WARNING_FLAME;
    }
  }

  dispose(): void {
    for (const mesh of [...this.painted, this.hazard, this.volt]) {
      mesh.geometry.dispose();
    }
  }
}
