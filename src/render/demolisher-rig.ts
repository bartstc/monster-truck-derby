import {
  Euler,
  type Material,
  MathUtils,
  Mesh,
  Object3D,
  Quaternion,
  Vector3,
} from "three";

import { DT } from "@/sim/constants";
import { type TruckState } from "@/sim/types";
import { type WreckingBallTuning } from "@/sim/vehicle/truck";

import {
  ARM_JOINT,
  ARM_LENGTH,
  BALL_REST,
  createArmGeometry,
  createBallGeometry,
  createBoomGeometry,
  createRopeGeometry,
  createTrailGeometry,
  TRAIL_PARTS,
} from "./demolisher-geometry";
import { TRUCK_ORDER } from "./layers";
import { type BodySize } from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";

/** The angle of the arm above the horizontal, in rad. */
const REST_RAD = 0.95;
const LIFTED_RAD = 1.25;
const SWING_RAD = 0.75;
/** The boom slides out by this distance, in m. */
const EXTENSION = 1.5;
/** The arm turns before the ball by this angle and pulls it on the rope. */
const LEAD_RAD = 0.3;
/** The time in which the arm goes from the warning to the swing, in ticks. */
const SWING_START_TICKS = 8;
/** The share of the warning in which the ball leaves its ring. Before it, only the arm goes up. */
const LEAVE_SHARE = 0.45;
/** The body leans away from the ball by this angle. */
const LEAN_RAD = (1.5 * Math.PI) / 180;
/** All times are in ticks. */
const DROP_TICKS = 18;
const SHAKE_TICKS = 10;
const SHAKE_RAD = 0.012;

const UP = new Vector3(0, 1, 0);
const AHEAD = new Vector3(0, 0, 1);

/**
 * The crane arm with its boom, the rope, the ball and its trail.
 * AIDEV-NOTE: Only visual. The angle of the ball follows the rule of `wrecking-ball.ts`, and its circle is horizontal in
 * the world, so the rig removes the tilt of the truck.
 */
export class DemolisherRig {
  readonly object = new Object3D();
  /** The parts with the paint of the truck. */
  readonly painted: Mesh[];
  /** The center of the ball, relative to the truck. */
  readonly ball = new Vector3(...BALL_REST);
  /** True while the ball goes around the truck. */
  swinging = false;
  /** The tilt of the body, in rad. */
  pitch = 0;
  roll = 0;

  private readonly activeTicks: number;
  private readonly warningTicks: number;
  private readonly arm: Mesh;
  private readonly boom: Mesh;
  private readonly rope: Mesh;
  private readonly ballMesh: Mesh;
  private readonly trail: Mesh;
  private readonly trailPart: number;
  private readonly from = new Vector3(...BALL_REST);
  private readonly target = new Vector3();
  private readonly tip = new Vector3();
  private readonly line = new Vector3();
  private readonly level = new Quaternion();
  private readonly turn = new Quaternion();
  private readonly tilt = new Quaternion();
  private readonly euler = new Euler();
  private endTick = -Infinity;
  private lift = REST_RAD;
  private liftFrom = REST_RAD;
  private extension = 0;
  private extensionFrom = 0;
  private lead = 0;
  private leadFrom = 0;

  constructor(
    size: BodySize,
    ramps: Ramps,
    atlas: PaintAtlas,
    material: Material,
    private readonly path: WreckingBallTuning
  ) {
    this.activeTicks = Math.round(path.activeSeconds / DT);
    this.warningTicks = Math.round(path.telegraphSeconds / DT);
    this.arm = new Mesh(createArmGeometry(size, ramps, atlas), material);
    this.boom = new Mesh(createBoomGeometry(size, ramps, atlas), material);
    this.rope = new Mesh(createRopeGeometry(size, ramps, atlas), material);
    this.ballMesh = new Mesh(createBallGeometry(size, ramps, atlas), material);
    const trail = createTrailGeometry(size, ramps, atlas, path.radius);
    this.trail = new Mesh(trail, material);
    this.trailPart = trail.getAttribute("position").count / TRAIL_PARTS;
    this.trail.visible = false;
    this.painted = [this.arm, this.boom, this.rope, this.ballMesh];
    for (const mesh of this.painted) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.renderOrder = TRUCK_ORDER;
    }
    this.object.add(...this.painted, this.trail);
  }

  /** `rotation` is the drawn rotation of the truck. */
  update(
    { powerTicks }: Readonly<TruckState>,
    rotation: Readonly<Quaternion>,
    wreck: boolean,
    alpha: number,
    tick: number
  ): void {
    const { ball, target, from } = this;
    const on = !wreck && powerTicks > 0;
    const warning = on && powerTicks > this.activeTicks;
    const swinging = on && !warning;
    // The ticks since the start of the active time. It is negative in the warning.
    const elapsed = this.activeTicks - powerTicks + alpha;

    if (on) {
      const angle = Math.max(
        0,
        (elapsed / this.activeTicks) * this.path.turns * 2 * Math.PI
      );
      this.aim(rotation, angle);
      const start = 1 + elapsed / this.warningTicks;
      const leave = MathUtils.smoothstep(start, 1 - LEAVE_SHARE, 1);
      ball.set(...BALL_REST).lerp(target, swinging ? 1 : leave);
      const swing = MathUtils.clamp(elapsed / SWING_START_TICKS, 0, 1);
      this.lift = swinging
        ? MathUtils.lerp(LIFTED_RAD, SWING_RAD, swing)
        : MathUtils.lerp(REST_RAD, LIFTED_RAD, Math.min(1, start * 2));
      this.extension = EXTENSION * MathUtils.smoothstep(start, 0.2, 1);
      this.lead = LEAD_RAD * swing;
      from.copy(ball);
      this.liftFrom = this.lift;
      this.extensionFrom = this.extension;
      this.leadFrom = this.lead;
      this.endTick = tick;
    } else {
      const share = Math.min(1, (tick - this.endTick) / DROP_TICKS);
      target.set(...BALL_REST);
      // The ball falls, so it is faster at the end.
      ball.copy(from).lerp(target, share * share);
      this.lift = MathUtils.lerp(this.liftFrom, REST_RAD, share);
      this.extension = this.extensionFrom * (1 - share);
      this.lead = this.leadFrom * (1 - share);
    }
    this.swinging = swinging;
    this.tiltBody(swinging, wreck, tick);
    this.place();
    this.trail.visible = swinging;
    if (swinging) {
      const quarter = this.activeTicks / this.path.turns / 4;
      const parts = Math.min(1, elapsed / quarter) * TRAIL_PARTS;
      this.trail.geometry.setDrawRange(0, Math.floor(parts) * this.trailPart);
    }
  }

  dispose(): void {
    this.object.traverse((child) => {
      if (child instanceof Mesh) (child as Mesh).geometry.dispose();
    });
  }

  /** Sets `target` to the point on the circle at `angle`, and turns the trail to it. 0 is the rear of the truck. */
  private aim(rotation: Readonly<Quaternion>, angle: number): void {
    const { line, level, turn, target, trail } = this;
    line.copy(AHEAD).applyQuaternion(rotation);
    const heading = Math.atan2(line.x, line.z);
    level.copy(rotation).invert();
    // The ball goes from the rear to the left side.
    turn.setFromAxisAngle(UP, heading + Math.PI - angle);
    trail.quaternion.copy(level).multiply(turn);
    target.set(0, 0, this.path.radius).applyQuaternion(trail.quaternion);
  }

  /** The body leans away from the ball. When the ball falls into its ring, the truck shakes one time. */
  private tiltBody(swinging: boolean, wreck: boolean, tick: number): void {
    if (swinging) {
      this.roll = (LEAN_RAD * this.ball.x) / this.path.radius;
      this.pitch = (-LEAN_RAD * this.ball.z) / this.path.radius;
      return;
    }
    this.roll = 0;
    const since = tick - this.endTick - DROP_TICKS;
    this.pitch =
      wreck || since < 0 || since > SHAKE_TICKS
        ? 0
        : Math.sin((since / SHAKE_TICKS) * Math.PI * 4) *
          SHAKE_RAD *
          (1 - since / SHAKE_TICKS);
  }

  /** The arm points a little before the ball, and the rope goes from the tip of the boom to the ball. */
  private place(): void {
    const { arm, boom, rope, ball, ballMesh, tip, line, tilt, euler } = this;
    tilt.setFromEuler(euler.set(this.pitch, 0, this.roll));
    const yaw = Math.atan2(ball.x - ARM_JOINT[0], ball.z - ARM_JOINT[2]);
    arm.position.set(...ARM_JOINT).applyQuaternion(tilt);
    arm.quaternion
      .setFromEuler(euler.set(-this.lift, yaw - this.lead, 0, "YXZ"))
      .premultiply(tilt);
    euler.order = "XYZ";
    boom.quaternion.copy(arm.quaternion);
    boom.position
      .set(0, 0, this.extension)
      .applyQuaternion(arm.quaternion)
      .add(arm.position);
    tip
      .set(0, 0, ARM_LENGTH)
      .applyQuaternion(arm.quaternion)
      .add(boom.position);
    line.subVectors(ball, tip);
    const length = line.length();
    rope.position.copy(tip);
    rope.scale.z = Math.max(0.05, length);
    if (length > 0) {
      rope.quaternion.setFromUnitVectors(AHEAD, line.divideScalar(length));
    }
    ballMesh.position.copy(ball);
    ballMesh.rotation.y = yaw;
  }
}
