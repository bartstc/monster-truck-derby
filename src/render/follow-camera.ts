import {
  MathUtils,
  OrthographicCamera,
  Quaternion,
  Vector2,
  Vector3,
} from "three";

import { type Vec3 } from "@/sim/types";

import { ART_BORDER, ART_H, ART_W } from "./art-resolution";

/** The data in `src/data/camera.json`. */
export interface CameraTuning {
  /** Height of the view in world units, while the truck stands. */
  viewHeight: number;
  /** Height of the view at `fastSpeed`. The same value as `viewHeight` removes the effect. */
  fastViewHeight: number;
  /** In meters per second. */
  fastSpeed: number;
  /** A larger value changes the height of the view faster. */
  zoomRatePerSecond: number;
  pitchDeg: number;
  yawDeg: number;
  distance: number;
  /** A larger value follows the truck faster. */
  followRatePerSecond: number;
  /** The camera looks at the place where the truck is after this time. */
  lookAheadSeconds: number;
  /** A large hit makes the view smaller by this share, and then larger again. */
  impactZoomShare: number;
  impactZoomInSeconds: number;
  impactZoomOutSeconds: number;
  /** Full Send of the player makes the view larger by this share, holds it, and then goes back. */
  kickZoomShare: number;
  kickInSeconds: number;
  kickHoldSeconds: number;
  kickBackSeconds: number;
  /** The largest shake of an impact in whole art pixels. The strikes have their own sizes. */
  impactShakePixels: number;
  impactShakeSeconds: number;
  /** A hit of the player with this damage, or a crush, is a large hit. The game reads these two values. */
  largeHitDamage: number;
  /** The picture stops for this time at a large hit. The sim continues. */
  hitstopSeconds: number;
  /** The explosion of a barrel shakes the picture when the player is nearer than this. In m. */
  explosionShakeMeters: number;
  /** The truck stands this far to the left of the center, in art pixels. The garage uses it. */
  truckLeftPixels?: number;
  /** The truck stands this far above the center, in art pixels. The garage uses it. */
  truckUpPixels?: number;
}

/** Space in front of and behind the visible floor, in meters. */
const DEPTH_MARGIN = 12;
/** The view height goes to a multiple of this value, so that it rests while the speed changes only a little. */
const ZOOM_STEP = 0.25;

/** Follows the truck on a grid of art pixels. The rotation is fixed. */
export class FollowCamera {
  readonly camera = new OrthographicCamera();
  /** The part of the movement that the grid removed, in art pixels. At most 0.5. */
  readonly snapError = new Vector2();
  /** The position of the camera on the grid, in whole art pixels. */
  readonly gridCell = new Vector2();
  private readonly focus = new Vector3();
  private readonly goal = new Vector3();
  private readonly viewPosition = new Vector3();
  private readonly inverseRotation = new Quaternion();
  private viewHeight = 0;
  private cutNext = true;
  /** The time since the last large hit. */
  private impactAge = Infinity;
  /** 0..1, multiplies the zoom of the last impact. */
  private impactStrength = 0;
  /** The time since the start of the shake, and its size in art pixels at the start. */
  private shakeAge = Infinity;
  private shakePixels = 0;
  /** The time since the last launch of Full Send. */
  private kickAge = Infinity;
  /** The share of the view that the impact and the kick remove now. Negative values make the view larger. */
  private zoom = 0;

  constructor(private readonly tuning: CameraTuning) {}

  /** The size of an art pixel in meters. */
  get texel(): number {
    return (this.viewHeight / ART_H) * (1 - this.zoom);
  }

  /** Starts the zoom and the shake of a large hit. `strength` is 0..1. */
  impact(strength: number): void {
    this.impactAge = 0;
    this.impactStrength = strength;
    this.startShake(this.tuning.impactShakePixels * strength);
  }

  /** Starts a shake of this size in art pixels, without a zoom. A larger shake that runs now continues. */
  startShake(pixels: number): void {
    const left = 1 - this.shakeAge / this.tuning.impactShakeSeconds;
    if (left > 0 && this.shakePixels * left > pixels) return;
    this.shakeAge = 0;
    this.shakePixels = pixels;
  }

  /** The player starts Full Send. */
  kick(): void {
    this.kickAge = 0;
  }

  /** The next update moves to the truck at once. */
  cut(): void {
    this.cutNext = true;
  }

  /** With `pixelated`, the camera snaps to the grid and the view includes the border. */
  update(
    position: Readonly<Vec3>,
    velocity: Readonly<Vec3>,
    deltaSeconds: number,
    pixelated: boolean
  ): void {
    const { camera, focus, goal, tuning } = this;
    goal.set(
      position.x + velocity.x * tuning.lookAheadSeconds,
      position.y,
      position.z + velocity.z * tuning.lookAheadSeconds
    );
    const share = 1 - Math.exp(-tuning.followRatePerSecond * deltaSeconds);
    focus.lerp(goal, this.cutNext ? 1 : share);
    this.updateViewHeight(Math.hypot(velocity.x, velocity.z), deltaSeconds);
    this.cutNext = false;

    const pitch = MathUtils.degToRad(tuning.pitchDeg);
    const yaw = MathUtils.degToRad(tuning.yawDeg);
    camera.position.set(
      focus.x + Math.sin(yaw) * Math.cos(pitch) * tuning.distance,
      focus.y + Math.sin(pitch) * tuning.distance,
      focus.z + Math.cos(yaw) * Math.cos(pitch) * tuning.distance
    );
    camera.rotation.set(-pitch, yaw, 0, "YXZ");

    this.impactAge += deltaSeconds;
    this.shakeAge += deltaSeconds;
    this.kickAge += deltaSeconds;
    this.zoom = this.impactZoom() - this.kickZoom();
    const { texel } = this;
    const border = pixelated ? ART_BORDER : 0;
    camera.top = texel * (ART_H / 2 + border);
    camera.bottom = -camera.top;
    camera.right = texel * (ART_W / 2 + border);
    camera.left = -camera.right;
    // Objects high above the arena must be in the range too, for example the lamps.
    const reach =
      this.viewHeight / 2 / Math.max(0.2, Math.tan(pitch)) + DEPTH_MARGIN;
    camera.near = tuning.distance - reach;
    camera.far = tuning.distance + reach;
    camera.updateProjectionMatrix();

    camera.translateX((tuning.truckLeftPixels ?? 0) * texel);
    camera.translateY(-(tuning.truckUpPixels ?? 0) * texel);
    this.snapError.set(0, 0);
    if (pixelated) this.snap(texel);
    this.shake(texel);
  }

  /** In, and then out again. The share of the view that the impact removes. */
  private impactZoom(): number {
    const { impactZoomShare, impactZoomInSeconds, impactZoomOutSeconds } =
      this.tuning;
    const age = this.impactAge;
    const total = impactZoomInSeconds + impactZoomOutSeconds;
    if (age >= total) return 0;
    const share =
      age < impactZoomInSeconds
        ? age / impactZoomInSeconds
        : 1 - (age - impactZoomInSeconds) / impactZoomOutSeconds;
    return impactZoomShare * this.impactStrength * share;
  }

  private kickZoom(): number {
    const { kickZoomShare, kickInSeconds, kickHoldSeconds, kickBackSeconds } =
      this.tuning;
    const age = this.kickAge;
    const back = (age - kickInSeconds - kickHoldSeconds) / kickBackSeconds;
    if (back >= 1) return 0;
    return kickZoomShare * Math.min(1, age / kickInSeconds, 1 - back);
  }

  /** Whole art pixels, after the snap, so that the picture stays on the grid. */
  private shake(texel: number): void {
    const left = 1 - this.shakeAge / this.tuning.impactShakeSeconds;
    if (left <= 0) return;
    const size = Math.max(1, Math.round(this.shakePixels * left));
    // Changes the direction each 1/30 s, as an animation in steps.
    const step = Math.floor(this.shakeAge * 30);
    const x = (step % 2 === 0 ? 1 : -1) * size;
    const y = (step % 3) - 1;
    this.camera.translateX(x * texel);
    this.camera.translateY(y * texel);
  }

  // AIDEV-NOTE: While the height changes, the size of an art pixel changes too, and static edges can shimmer.
  private updateViewHeight(speed: number, deltaSeconds: number): void {
    const { viewHeight, fastViewHeight, fastSpeed, zoomRatePerSecond } =
      this.tuning;
    // The square keeps the view almost constant at a low speed.
    const share = Math.min(1, speed / fastSpeed) ** 2;
    const extra = (fastViewHeight - viewHeight) * share;
    const goal = viewHeight + Math.round(extra / ZOOM_STEP) * ZOOM_STEP;
    const rate = 1 - Math.exp(-zoomRatePerSecond * deltaSeconds);
    const next = MathUtils.lerp(this.viewHeight, goal, rate);
    this.viewHeight =
      this.cutNext || Math.abs(goal - next) < 0.01 ? goal : next;
  }

  private snap(texel: number): void {
    const { camera, viewPosition, gridCell, snapError } = this;
    this.inverseRotation.copy(camera.quaternion).invert();
    viewPosition.copy(camera.position).applyQuaternion(this.inverseRotation);
    const x = viewPosition.x / texel;
    const y = viewPosition.y / texel;
    gridCell.set(Math.round(x), Math.round(y));
    snapError.set(x - gridCell.x, y - gridCell.y);

    viewPosition.x = gridCell.x * texel;
    viewPosition.y = gridCell.y * texel;
    camera.position.copy(viewPosition).applyQuaternion(camera.quaternion);
  }
}
