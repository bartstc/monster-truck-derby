import { Group, Vector3 } from "three";

import {
  type PowerId,
  type TrailState,
  type TruckState,
  type Vec3,
} from "@/sim/types";

import { type Ramps } from "./paint-map";
import { WreckFire, type WreckFireTuning } from "./wreck-fire";

export interface PowerParticlesTuning {
  /** Dracula: drops that fall from the truck while the drain is loaded, and a splash at the heal. */
  blood: WreckFireTuning;
  /** Toxic: bubbles that pop up from the truck and the trail. */
  acid: WreckFireTuning;
  /** Frost: cold vapor that rises from the truck, the trail and a frozen truck. */
  vapor: WreckFireTuning;
}

/** The first ids of the trail emitters, so that they do not share a timer with a truck. */
const TRAIL_ID = 1000;
const FROZEN_ID = 500;
/** The share of the trail segments that emit in one frame. */
const TRAIL_SHARE = 0.5;

/**
 * Particles of the powers: blood for Dracula, acid for Toxic and vapor for Frost. Three draw calls.
 * AIDEV-NOTE: Visual randomness only, so `Math.random` is correct here.
 */
export class PowerParticles {
  readonly object = new Group();
  private readonly blood: WreckFire;
  private readonly acid: WreckFire;
  private readonly vapor: WreckFire;
  private readonly point = new Vector3();

  constructor(ramps: Ramps, tuning: PowerParticlesTuning) {
    // Blood has no glow, so that it looks wet and dark, not like neon.
    this.blood = new WreckFire(
      [ramps.blood[2], ramps.blood[1], ramps.blood[0], ramps.ink[0]],
      tuning.blood,
      false
    );
    this.acid = new WreckFire(
      [ramps.toxic[2], ramps.toxic[1], ramps.hazard[1], ramps.teal[1]],
      tuning.acid
    );
    this.vapor = new WreckFire(
      [ramps.chrome[1], ramps.cyan[2], ramps.blue[2]],
      tuning.vapor,
      false
    );
    this.object.add(this.blood.object, this.acid.object, this.vapor.object);
  }

  /** Call it for each truck in each frame. `position` is the drawn position. */
  updateTruck(
    position: Readonly<Vector3>,
    truck: Readonly<TruckState>,
    seconds: number
  ): void {
    if (truck.hp === 0) return;
    if (truck.frozenTicks > 0) {
      this.vapor.burn(FROZEN_ID + truck.id, position, seconds);
    }
    if (truck.powerTicks === 0) return;
    this.point.copy(position);
    if (truck.type === "dracula") {
      this.point.y += 1.2;
      this.blood.burn(truck.id, this.point, seconds);
    }
    if (truck.type === "toxic") this.acid.burn(truck.id, position, seconds);
    if (truck.type === "frost") {
      this.point.y += 0.8;
      this.vapor.burn(truck.id, this.point, seconds);
    }
  }

  /** Bubbles and vapor on some trail segments in each frame. */
  updateTrails(trails: readonly TrailState[], seconds: number): void {
    for (let i = 0; i < trails.length; i++) {
      const trail = trails[i];
      if (trail.ticks === 0 || Math.random() > TRAIL_SHARE) continue;
      this.point.set(trail.x, 0.1, trail.z);
      const fire = trail.power === "toxic" ? this.acid : this.vapor;
      fire.burn(TRAIL_ID + i, this.point, seconds);
    }
  }

  /** A splash at the release or the start of a power. */
  release(power: PowerId, pos: Readonly<Vec3>, seconds: number): void {
    this.point.set(pos.x, pos.y + 0.6, pos.z);
    if (power === "drain") this.blood.blast(this.point, seconds);
    if (power === "toxic") this.acid.blast(this.point, seconds);
    if (power === "cryo") this.vapor.blast(this.point, seconds);
  }

  update(seconds: number): void {
    this.blood.update(seconds);
    this.acid.update(seconds);
    this.vapor.update(seconds);
  }

  clear(): void {
    this.blood.clear();
    this.acid.clear();
    this.vapor.clear();
  }

  dispose(): void {
    this.blood.dispose();
    this.acid.dispose();
    this.vapor.dispose();
  }
}
