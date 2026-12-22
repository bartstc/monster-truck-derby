import { type Material, Mesh, Object3D } from "three";

import {
  createBunkerBoltsGeometry,
  createBunkerCoreGeometry,
  createBunkerDialGeometry,
  createBunkerDialGlowGeometry,
  createBunkerLampsGeometry,
  createBunkerPlatesGeometry,
  createBunkerRamGeometry,
  DIAL_CENTER,
} from "./bunker-geometry";
import { EFFECT_LAYER, TRUCK_ORDER } from "./layers";
import { type BodySize, MODEL_HALF_SIZE } from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";

/** All times are in ticks. */
const OPEN_TICKS = 14;
const FLASH_TICKS = 5;
const END_TICKS = 45;
const TICKS_PER_BLINK = 5;
/** The plates move in this number of steps, as in a pixel animation. */
const STEPS = 4;
/** The closed position: the plates are in front of the wheels. The width is a scale, the others are in model meters. */
const CLOSED_WIDTH = 1.58;
const CLOSED_Z = 0.92;
const CLOSED_DROP = -0.12;
const RAM_LIFT = 0.42;
/** The bolts of the vault are longer by this factor at the lock. */
const BOLT_LENGTH = 1.42;
/** The dial turns only in the telegraph, to the lock. */
const LOCK_TURN_RAD = Math.PI * 2;
/** Idle: the core lamps are off for the first part of this time. */
const CORE_TICKS = 90;
const CORE_OFF_TICKS = 24;
/** The body goes down on its springs while the plates are closed, in meters. */
const CROUCH = -0.12;

/**
 * The side plates, the ram and the vault of Bunker. In the telegraph of Brace they close, and after Brace they open.
 * The amber light in the dial and the hood shows that Brace is ready. It is dark in the cooldown.
 * AIDEV-NOTE: Only visual. The collision shell does not change when the plates move.
 */
export class BunkerRig {
  readonly object = new Object3D();
  /** The parts with the paint of the truck. */
  readonly painted: Mesh[];
  /** The body height offset, in meters. */
  dip = 0;
  /** True only in the frame where the plates lock. */
  locked = false;

  private readonly plates: Mesh[] = [];
  private readonly lamps: Mesh[] = [];
  private readonly flashes: Mesh[] = [];
  private readonly ram: Mesh;
  private readonly bolts: Mesh;
  private readonly dial: Mesh;
  private readonly dialGlow: Mesh;
  private readonly core: Mesh;
  private readonly scaleY: number;
  private readonly scaleZ: number;
  private telegraphTicks = 1;
  private wasClosing = false;
  private wasActive = false;
  private openTick = -Infinity;
  private hitTick = -Infinity;

  constructor(
    size: BodySize,
    ramps: Ramps,
    atlas: PaintAtlas,
    material: Material,
    glowMaterial: Material,
    private readonly activeTicks: number
  ) {
    this.scaleY = size.halfHeight / MODEL_HALF_SIZE.y;
    this.scaleZ = size.halfLength / MODEL_HALF_SIZE.z;
    for (const end of [1, -1] as const) {
      const plate = new Mesh(
        createBunkerPlatesGeometry(size, ramps, atlas, end),
        material
      );
      const glow = (flash: boolean): Mesh => {
        const mesh = new Mesh(
          createBunkerLampsGeometry(size, ramps, atlas, end, flash),
          glowMaterial
        );
        mesh.layers.set(EFFECT_LAYER);
        mesh.visible = false;
        plate.add(mesh);
        return mesh;
      };
      this.lamps.push(glow(false));
      this.flashes.push(glow(true));
      this.plates.push(plate);
    }
    this.ram = new Mesh(createBunkerRamGeometry(size, ramps, atlas), material);
    this.bolts = new Mesh(
      createBunkerBoltsGeometry(size, ramps, atlas),
      material
    );
    this.dial = new Mesh(
      createBunkerDialGeometry(size, ramps, atlas),
      material
    );
    this.dial.position.set(
      0,
      DIAL_CENTER[1] * this.scaleY,
      DIAL_CENTER[2] * this.scaleZ
    );
    this.dialGlow = new Mesh(
      createBunkerDialGlowGeometry(size, ramps, atlas),
      glowMaterial
    );
    this.core = new Mesh(
      createBunkerCoreGeometry(size, ramps, atlas),
      glowMaterial
    );
    for (const mesh of [this.dialGlow, this.core]) {
      mesh.layers.set(EFFECT_LAYER);
    }
    this.dial.add(this.dialGlow);
    this.object.add(this.core);
    this.painted = [...this.plates, this.ram, this.bolts, this.dial];
    for (const mesh of this.painted) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.renderOrder = TRUCK_ORDER;
      this.object.add(mesh);
    }
  }

  /** A blocked hit: the plates flash. */
  hit(tick: number): void {
    this.hitTick = tick;
  }

  update(
    powerTicks: number,
    cooldownTicks: number,
    wreck: boolean,
    tick: number
  ): void {
    const wait = powerTicks - this.activeTicks;
    const closing = !wreck && wait > 0;
    if (closing && !this.wasClosing) this.telegraphTicks = wait;
    this.wasClosing = closing;
    const active = !wreck && powerTicks > 0 && !closing;
    this.locked = active && !this.wasActive;
    if (this.wasActive && !active) this.openTick = tick;
    this.wasActive = active;

    const share = active
      ? 1
      : closing
        ? 1 - (wait - 1) / this.telegraphTicks
        : Math.max(0, 1 - (tick - this.openTick) / OPEN_TICKS);
    const closed = Math.ceil(share * STEPS) / STEPS;
    for (let i = 0; i < this.plates.length; i++) {
      const plate = this.plates[i];
      plate.scale.x = 1 + (CLOSED_WIDTH - 1) * closed;
      plate.position.y = CLOSED_DROP * closed * this.scaleY;
      plate.position.z =
        (i === 0 ? CLOSED_Z : -CLOSED_Z) * closed * this.scaleZ;
    }
    this.ram.position.y = RAM_LIFT * closed * this.scaleY;
    this.bolts.scale.x = 1 + (BOLT_LENGTH - 1) * closed;
    this.dip = CROUCH * closed;
    this.dial.rotation.y = closing ? LOCK_TURN_RAD * share : 0;

    const flash = active && tick - this.hitTick < FLASH_TICKS;
    // In the last part the lamps blink, so that the attacker sees the end.
    const lit =
      active &&
      (powerTicks > END_TICKS ||
        Math.floor(powerTicks / TICKS_PER_BLINK) % 2 === 0);
    const ready = !wreck && powerTicks === 0 && cooldownTicks === 0;
    this.dialGlow.visible = ready || closing || lit;
    this.core.visible =
      closing || lit || (ready && tick % CORE_TICKS >= CORE_OFF_TICKS);
    for (const lamp of this.lamps) lamp.visible = lit && !flash;
    for (const mesh of this.flashes) mesh.visible = flash;
  }

  dispose(): void {
    this.object.traverse((child) => {
      if (child instanceof Mesh) (child as Mesh).geometry.dispose();
    });
  }
}
