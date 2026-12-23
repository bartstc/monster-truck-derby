import { type Material, Mesh, Object3D } from "three";

import { type TruckState } from "@/sim/types";

import { EFFECT_LAYER, TRUCK_ORDER } from "./layers";
import { type BodySize, MODEL_HALF_SIZE } from "./mesh-builder";
import {
  createNomadFlagGeometry,
  createNomadSlitLightGeometry,
  createNomadSpikesGeometry,
  createNomadTentGeometry,
  createNomadTipsGeometry,
  FLAG_PART,
  FLAG_POINTS,
  SPIKE_GROUPS,
} from "./nomad-geometry";
import { type PaintAtlas, type Ramps } from "./paint-map";

/** All times are in ticks. */
const OUT_TICKS = 3;
const IN_TICKS = 12;
/** The light goes over all groups in this time. */
const LIGHT_TICKS = 30;
/** The flags are up behind the truck at this speed, in m/s. */
const FLAG_SPEED = 20;
const FLAG_LIFT_RAD = 0.75;
/** A flag hangs a little to the outside when the truck stands. */
const FLAG_OUT_RAD = 0.45;
/** The flags always move a little, and more at a high speed. */
const FLAG_WAVE_RAD = 0.12;
const FLAG_FAST_WAVE_RAD = 0.22;
const FLAG_WAVE_RATE = 0.16;

/**
 * The hidden spikes, the tent, the lamp slits and the two flags of Nomad.
 * AIDEV-NOTE: Only visual. The collision shell does not change when the spikes move.
 */
export class NomadRig {
  readonly object = new Object3D();
  /** The parts with the paint of the truck. */
  readonly painted: Mesh[];
  /** True in the active time of the power. */
  out = false;
  /** True only in the frame where the spikes jump out. */
  launched = false;

  private readonly spikes: Mesh[] = [];
  private readonly tips: Mesh[] = [];
  private readonly slitLight: Mesh;
  /** The part at the pole. Its child is the free end. */
  private readonly flags: Mesh[] = [];
  private readonly flagEnds: Mesh[] = [];
  private readonly scaleX: number;
  private readonly scaleY: number;
  private readonly scaleZ: number;
  private inTick = -Infinity;

  constructor(
    size: BodySize,
    ramps: Ramps,
    atlas: PaintAtlas,
    material: Material,
    glowMaterial: Material,
    private readonly activeTicks: number
  ) {
    this.scaleX = size.halfWidth / MODEL_HALF_SIZE.x;
    this.scaleY = size.halfHeight / MODEL_HALF_SIZE.y;
    this.scaleZ = size.halfLength / MODEL_HALF_SIZE.z;
    for (const group of SPIKE_GROUPS) {
      const spikes = new Mesh(
        createNomadSpikesGeometry(size, ramps, atlas, group),
        material
      );
      const tips = new Mesh(
        createNomadTipsGeometry(size, ramps, atlas, group),
        glowMaterial
      );
      tips.layers.set(EFFECT_LAYER);
      tips.visible = false;
      spikes.add(tips);
      this.spikes.push(spikes);
      this.tips.push(tips);
    }
    const tent = new Mesh(
      createNomadTentGeometry(size, ramps, atlas),
      material
    );
    FLAG_POINTS.forEach(([x, y, z], i) => {
      const color = i === 0 ? ramps.blood[2] : ramps.ink[0];
      const flag = new Mesh(
        createNomadFlagGeometry(size, color, atlas, false),
        material
      );
      const end = new Mesh(
        createNomadFlagGeometry(size, color, atlas, true),
        material
      );
      flag.position.set(x * this.scaleX, y * this.scaleY, z * this.scaleZ);
      end.position.z = -FLAG_PART * this.scaleZ;
      flag.add(end);
      this.flags.push(flag);
      this.flagEnds.push(end);
    });
    this.slitLight = new Mesh(
      createNomadSlitLightGeometry(size, ramps, atlas),
      glowMaterial
    );
    this.slitLight.layers.set(EFFECT_LAYER);
    this.slitLight.visible = false;
    this.object.add(...this.spikes, tent, ...this.flags, this.slitLight);
    this.painted = [...this.spikes, tent, ...this.flags, ...this.flagEnds];
    for (const mesh of this.painted) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.renderOrder = TRUCK_ORDER;
    }
  }

  update(
    { powerTicks, vel }: Readonly<TruckState>,
    wreck: boolean,
    tick: number
  ): void {
    const warning = !wreck && powerTicks > this.activeTicks;
    const out = !wreck && powerTicks > 0 && !warning;
    this.launched = out && !this.out;
    if (this.out && !out) this.inTick = tick;
    this.out = out;

    const share = out
      ? Math.min(1, (this.activeTicks - powerTicks + 1) / OUT_TICKS)
      : Math.max(0, 1 - (tick - this.inTick) / IN_TICKS);
    const lit = Math.floor(
      ((tick % LIGHT_TICKS) / LIGHT_TICKS) * this.spikes.length
    );
    for (let i = 0; i < this.spikes.length; i++) {
      const { out: direction, rest, length } = SPIKE_GROUPS[i];
      const inside = (rest - length) * (1 - share);
      this.spikes[i].position.set(
        direction[0] * inside * this.scaleX,
        direction[1] * inside * this.scaleY,
        direction[2] * inside * this.scaleZ
      );
      this.tips[i].visible = out && i === lit;
    }
    this.slitLight.visible = warning || out;
    this.wave(wreck ? 0 : Math.hypot(vel.x, vel.z), tick);
  }

  dispose(): void {
    this.object.traverse((child) => {
      if (child instanceof Mesh) (child as Mesh).geometry.dispose();
    });
  }

  /** The flags go up behind the truck with the speed, and their ends follow the wave later. */
  private wave(speed: number, tick: number): void {
    const share = Math.min(1, speed / FLAG_SPEED);
    const height = FLAG_WAVE_RAD + FLAG_FAST_WAVE_RAD * share;
    for (let i = 0; i < this.flags.length; i++) {
      const side = i === 0 ? 1 : -1;
      const phase = tick * FLAG_WAVE_RATE * (1 + share) + i * 1.7;
      const { rotation } = this.flags[i];
      rotation.x = FLAG_LIFT_RAD * share;
      rotation.y =
        -side * FLAG_OUT_RAD * (1 - share) + Math.sin(phase) * height;
      this.flagEnds[i].rotation.y = Math.sin(phase - 1.2) * height * 1.8;
    }
  }
}
