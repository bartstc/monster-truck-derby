import { type Material, Mesh, Object3D } from "three";

import { type TruckState } from "@/sim/types";

import {
  createJetBladesGeometry,
  createJetFlameGeometry,
  createJetGeometry,
  createJetHeatGeometry,
  JET_CENTER,
  JUNKBURNER_HEAT_STEPS,
  NOZZLE_Z,
} from "./junkburner-geometry";
import { EFFECT_LAYER, TRUCK_ORDER } from "./layers";
import { type BodySize, MODEL_HALF_SIZE } from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";

/** All times are in ticks. */
const FLASH_TICKS = 3;
const STRETCH_TICKS = 6;
const JUMP_TICKS = 10;
/** The flame becomes shorter in this time after the kick. */
const TAIL_TICKS = 45;
/** After the launch, the nozzle is hot for this time, and then it is black until the power is ready. */
const HOT_TICKS = 150;
const WARM_TICKS = 270;
const COUGH_TICKS = 9;
const TICKS_PER_IDLE_SHAKE = 8;
const TICKS_PER_FULL_SHAKE = 3;
const TICKS_PER_SLOW_BLADE = 14;
const TICKS_PER_FAST_BLADE = 2;
const TICKS_PER_FLAME_STEP = 3;
/** The blades have three poses in place of a real rotation. */
const BLADE_POSES = 3;
const BLADE_POSE_RAD = (Math.PI * 2) / 5 / BLADE_POSES;
/** In meters. The shake is one art pixel. */
const SHAKE = 0.06;
const KICK_FLAME = 3;
const END_FLAME = 0.5;
const COUGH_FLAME = 0.6;
const FLAME_FLICKER = [1, 0.88, 1.06, 0.94];
/** The rear goes down by 0.1 m in the charge, and jumps up at the launch. Positive values lift the rear. */
const CHARGE_PITCH_RAD = -0.045;
const JUMP_PITCH_RAD = 0.05;
const STRETCH = 1.05;
/** Above this speed the jet shakes fast, in m/s. */
const FULL_THROTTLE_SPEED = 18;

/**
 * The jet of Junkburner, and all parts of the truck that move or glow in Full Send. It reads only the truck state.
 * AIDEV-NOTE: Only visual. The pitch and the stretch of the body must never go to the sim.
 */
export class JunkburnerRig {
  readonly object = new Object3D();
  /** The parts with the paint of the truck. */
  readonly painted: Mesh[];
  pitch = 0;
  stretch = 1;
  /** 0 to 1 in the charge, else 0. */
  charge = 0;
  /** The particles read these flags. `launched` and `coughed` are true only in the frame where they start. */
  launched = false;
  coughed = false;
  kicking = false;
  overspeed = false;
  cooling = false;

  private readonly blades: Mesh;
  private readonly heat: Mesh[] = [];
  private readonly cold: Mesh;
  private readonly flame: Mesh;
  private chargeTicks = 1;
  private wasKicking = false;
  private wasCharging = false;
  private wasCooling = false;
  private launchTick = -Infinity;
  private coughTick = -Infinity;

  constructor(
    size: BodySize,
    ramps: Ramps,
    atlas: PaintAtlas,
    material: Material,
    glowMaterial: Material,
    private readonly launchTicks: number
  ) {
    const jet = new Mesh(createJetGeometry(size, ramps, atlas), material);
    this.blades = new Mesh(
      createJetBladesGeometry(size, ramps, atlas),
      material
    );
    const centerY = (JET_CENTER[1] * size.halfHeight) / MODEL_HALF_SIZE.y;
    this.blades.position.y = centerY;
    this.painted = [jet, this.blades];
    for (const mesh of this.painted) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.renderOrder = TRUCK_ORDER;
    }
    const glow = (geometry: Mesh["geometry"]): Mesh => {
      const mesh = new Mesh(geometry, glowMaterial);
      mesh.layers.set(EFFECT_LAYER);
      mesh.visible = false;
      this.object.add(mesh);
      return mesh;
    };
    for (let step = 0; step < JUNKBURNER_HEAT_STEPS; step++) {
      this.heat.push(glow(createJetHeatGeometry(size, ramps, atlas, step)));
    }
    this.cold = glow(createJetHeatGeometry(size, ramps, atlas, null));
    this.flame = glow(createJetFlameGeometry(size, ramps, atlas));
    this.flame.position.set(
      0,
      centerY,
      ((NOZZLE_Z + 0.05) * size.halfLength) / MODEL_HALF_SIZE.z
    );
    this.object.add(jet, this.blades);
  }

  update(curr: Readonly<TruckState>, wreck: boolean, tick: number): void {
    const { launchTicks, blades, object } = this;
    const { powerTicks } = curr;
    const wait = powerTicks - launchTicks;
    const charging = !wreck && wait > 0;
    if (charging && !this.wasCharging) this.chargeTicks = wait;
    this.wasCharging = charging;
    this.charge = charging ? 1 - (wait - 1) / this.chargeTicks : 0;

    this.kicking = !wreck && powerTicks > 0 && !charging;
    this.launched = this.kicking && !this.wasKicking;
    this.wasKicking = this.kicking;
    if (this.launched) this.launchTick = tick;
    const age = tick - this.launchTick;
    this.overspeed =
      !wreck && !this.kicking && (curr.launchX !== 0 || curr.launchZ !== 0);

    const cooling = !wreck && curr.powerCooldownTicks > 0;
    this.cooling = cooling && !this.kicking;
    this.coughed = this.wasCooling && !cooling && !wreck;
    this.wasCooling = cooling;
    if (this.coughed) this.coughTick = tick;
    const coughing = !wreck && tick - this.coughTick < COUGH_TICKS;

    this.updateHeat(age, coughing);
    this.updateFlame(age, coughing, tick);

    const full = charging || this.kicking || curr.speed > FULL_THROTTLE_SPEED;
    const shakeTicks = full ? TICKS_PER_FULL_SHAKE : TICKS_PER_IDLE_SHAKE;
    object.position.y =
      !wreck && Math.floor(tick / shakeTicks) % 2 === 0 ? SHAKE : 0;
    const bladeTicks =
      charging || this.kicking ? TICKS_PER_FAST_BLADE : TICKS_PER_SLOW_BLADE;
    if (!wreck) {
      blades.rotation.z =
        (Math.floor(tick / bladeTicks) % BLADE_POSES) * BLADE_POSE_RAD;
    }

    const jump = !wreck && age < JUMP_TICKS;
    this.pitch = charging
      ? CHARGE_PITCH_RAD * this.charge
      : jump
        ? JUMP_PITCH_RAD * (1 - age / JUMP_TICKS)
        : 0;
    this.stretch = !wreck && age < STRETCH_TICKS ? STRETCH : 1;
  }

  dispose(): void {
    this.object.traverse((child) => {
      if (child instanceof Mesh) (child as Mesh).geometry.dispose();
    });
  }

  /** Charge: blood, hazard, volt. After the launch the nozzle cools down, and then it is black until it is ready. */
  private updateHeat(age: number, coughing: boolean): void {
    let step = -1;
    if (this.charge > 0) {
      step = Math.min(
        JUNKBURNER_HEAT_STEPS - 1,
        Math.floor(this.charge * JUNKBURNER_HEAT_STEPS)
      );
    } else if (this.kicking) step = 2;
    else if (coughing || this.overspeed) step = 1;
    else if (this.cooling && age < HOT_TICKS) step = 1;
    else if (this.cooling && age < WARM_TICKS) step = 0;
    for (let i = 0; i < this.heat.length; i++) {
      this.heat[i].visible = i === step;
    }
    this.cold.visible = this.cooling && step < 0;
  }

  private updateFlame(age: number, coughing: boolean, tick: number): void {
    const { flame } = this;
    flame.visible = this.kicking || this.overspeed || coughing;
    if (!flame.visible) return;
    const step = Math.floor(tick / TICKS_PER_FLAME_STEP) % FLAME_FLICKER.length;
    const tail = Math.min(1, (age - this.launchTicks) / TAIL_TICKS);
    const length = this.kicking
      ? KICK_FLAME
      : this.overspeed
        ? KICK_FLAME + (END_FLAME - KICK_FLAME) * tail
        : COUGH_FLAME;
    const flash = this.kicking && age < FLASH_TICKS;
    flame.scale.set(
      flash ? 1.8 : 1,
      flash ? 1.8 : 1,
      length * FLAME_FLICKER[step]
    );
  }
}
