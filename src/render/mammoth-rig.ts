import { type Material, Mesh, Object3D } from "three";

import { EFFECT_LAYER, TRUCK_ORDER } from "./layers";
import {
  createMammothEyeGeometry,
  createMammothRidgeGeometry,
  createMammothTrunkGeometry,
  createMammothTuskGeometry,
  TRUNK_PIVOT,
  TUSK_PARTS,
} from "./mammoth-geometry";
import { type BodySize, MODEL_HALF_SIZE } from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";

/** All times are in ticks. The trunk, the ridge and the eyes move in this time at the start. */
const START_TICKS = 24;
const START_STEPS = 4;
const TICKS_PER_EYE_FLASH = 4;
/** The trunk goes forward and up by this angle. */
const TRUNK_LIFT_RAD = -2;
/** The lifted trunk is longer by this share, so that it shows between the tusks. */
const TRUNK_STRETCH = 0.2;
/** In meters. */
const RIDGE_RISE = 0.2;
const BODY_DIP = 0.05;
const DIP_TICKS = 8;
/** The last part of the load time: the stomps are faster and the tusks flicker. */
const END_TICKS = 60;
const STOMP_TICKS = 30;
const FAST_STOMP_TICKS = 15;
const TICKS_PER_FLICKER = 3;
/** The hit: the tusks move forward. In meters. */
const LUNGE = 0.3;
const LUNGE_TICKS = 6;
const FADE_TICKS = 18;

/**
 * The parts of Mammoth that move or glow in Stampede: the trunk, the ridge, the tusks and the eyes. It reads only the
 * truck state and the `power` event. AIDEV-NOTE: Only visual. The body dip must never go to the sim.
 */
export class MammothRig {
  readonly object = new Object3D();
  /** The parts with the paint of the truck. */
  readonly painted: Mesh[];
  /** The body is lower by this distance after a stomp. In meters, 0 or negative. */
  dip = 0;
  /** Each flag is true only in the frame where the event starts. The particles read them. */
  started = false;
  stomped = false;
  missed = false;

  private readonly trunk: Mesh;
  private readonly ridge: Mesh;
  private readonly tusks = new Object3D();
  private readonly hazard: Mesh;
  private readonly volt: Mesh;
  private readonly white: Mesh;
  private readonly eyes: Mesh;
  private readonly eyeFlash: Mesh;
  /** The vertices of one tusk part, on both sides. */
  private readonly partVertices: number;
  private wasLoaded = false;
  private stomp = 0;
  private hitTick = -Infinity;
  private endTick = -Infinity;

  constructor(
    size: BodySize,
    ramps: Ramps,
    atlas: PaintAtlas,
    material: Material,
    glowMaterial: Material,
    private readonly loadTicks: number
  ) {
    const glow = (geometry: Mesh["geometry"]): Mesh => {
      const mesh = new Mesh(geometry, glowMaterial);
      mesh.layers.set(EFFECT_LAYER);
      mesh.visible = false;
      return mesh;
    };
    const tuskGlow = (color: string): Mesh =>
      glow(createMammothTuskGeometry(size, atlas, color));

    const tusk = new Mesh(
      createMammothTuskGeometry(size, atlas, ramps.bone[0], [
        ramps.ink[0],
        ramps.navy[1],
        ramps.navy[2],
      ]),
      material
    );
    this.trunk = new Mesh(
      createMammothTrunkGeometry(size, ramps, atlas),
      material
    );
    this.trunk.position.set(
      0,
      (TRUNK_PIVOT[0] * size.halfHeight) / MODEL_HALF_SIZE.y,
      (TRUNK_PIVOT[1] * size.halfLength) / MODEL_HALF_SIZE.z
    );
    this.ridge = new Mesh(
      createMammothRidgeGeometry(size, ramps, atlas),
      material
    );
    this.painted = [tusk, this.trunk, this.ridge];
    for (const mesh of this.painted) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.renderOrder = TRUCK_ORDER;
    }

    this.hazard = tuskGlow(ramps.hazard[1]);
    this.volt = tuskGlow(ramps.volt[1]);
    this.white = tuskGlow(ramps.chrome[1]);
    this.partVertices =
      this.hazard.geometry.getAttribute("position").count / TUSK_PARTS;
    this.eyes = glow(createMammothEyeGeometry(size, atlas, ramps.hazard[1]));
    this.eyeFlash = glow(createMammothEyeGeometry(size, atlas, ramps.volt[1]));
    this.tusks.add(tusk, this.hazard, this.volt, this.white);
    this.object.add(
      this.tusks,
      this.trunk,
      this.ridge,
      this.eyes,
      this.eyeFlash
    );
  }

  /** The `power` event of this truck: its hit pushed a target. */
  hit(tick: number): void {
    this.hitTick = tick;
  }

  /** `powerTicks` is the rest of the load time. */
  update(powerTicks: number, wreck: boolean, tick: number): void {
    const loaded = powerTicks > 0 && !wreck;
    const { wasLoaded } = this;
    this.wasLoaded = loaded;
    this.started = loaded && !wasLoaded;
    const ended = !loaded && wasLoaded;
    // The event comes in the tick in which `powerTicks` goes to 0.
    const sinceHit = tick - this.hitTick;
    this.missed = ended && !wreck && sinceHit > LUNGE_TICKS;
    if (ended) this.endTick = tick;

    const elapsed = this.loadTicks - powerTicks;
    const lift = loaded
      ? Math.min(
          1,
          Math.ceil((elapsed / START_TICKS) * START_STEPS) / START_STEPS
        )
      : 0;
    this.trunk.rotation.x = TRUNK_LIFT_RAD * lift;
    this.trunk.scale.y = 1 + TRUNK_STRETCH * lift;
    this.ridge.position.y = RIDGE_RISE * lift;
    this.eyes.visible = loaded;
    this.eyeFlash.visible =
      loaded &&
      elapsed < START_TICKS &&
      Math.floor(elapsed / TICKS_PER_EYE_FLASH) % 2 === 0;

    this.updateStomp(loaded && elapsed >= START_TICKS, powerTicks);
    this.updateTusks(loaded, wreck, powerTicks, sinceHit, tick);
  }

  dispose(): void {
    const { painted, hazard, volt, white, eyes, eyeFlash } = this;
    for (const mesh of [...painted, hazard, volt, white, eyes, eyeFlash]) {
      mesh.geometry.dispose();
    }
  }

  private updateStomp(on: boolean, powerTicks: number): void {
    const period = powerTicks > END_TICKS ? STOMP_TICKS : FAST_STOMP_TICKS;
    // The number of the stomp goes down to 0. It is different for each stomp, also when the period changes.
    const stomp = on ? Math.ceil(powerTicks / period) * period : 0;
    this.stomped = on && stomp !== this.stomp;
    this.stomp = stomp;
    const age = stomp - powerTicks;
    this.dip = on && age < DIP_TICKS ? -BODY_DIP : 0;
  }

  /** Loaded: hazard and then volt go from the base to the tip. Hit: a white flash. End: the glow goes back to the base. */
  private updateTusks(
    loaded: boolean,
    wreck: boolean,
    powerTicks: number,
    sinceHit: number,
    tick: number
  ): void {
    const { tusks, white } = this;
    const lunge = !wreck && sinceHit >= 0 && sinceHit < LUNGE_TICKS;
    tusks.position.z = lunge ? LUNGE : 0;
    white.visible = lunge;

    let hazard = 0;
    let volt = 0;
    if (loaded && powerTicks <= END_TICKS) {
      hazard = TUSK_PARTS;
      volt = Math.floor(powerTicks / TICKS_PER_FLICKER) % 2 ? 0 : TUSK_PARTS;
    } else if (loaded) {
      const share =
        (this.loadTicks - powerTicks) / (this.loadTicks - END_TICKS);
      const steps = Math.floor(share * TUSK_PARTS * 2) + 1;
      hazard = Math.min(TUSK_PARTS, steps);
      volt = Math.max(0, steps - TUSK_PARTS);
    } else if (!wreck) {
      const left = 1 - (tick - this.endTick) / FADE_TICKS;
      hazard = Math.max(0, Math.ceil(left * TUSK_PARTS));
    }
    this.showParts(this.hazard, hazard);
    this.showParts(this.volt, volt);
  }

  /** Shows the first `count` parts of a tusk glow, from the base. */
  private showParts(mesh: Mesh, count: number): void {
    mesh.visible = count > 0;
    mesh.geometry.setDrawRange(0, count * this.partVertices);
  }
}
