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
  /** Height of the view in world units. */
  viewHeight: number;
  pitchDeg: number;
  yawDeg: number;
  distance: number;
  /** A larger value follows the truck faster. */
  followRatePerSecond: number;
  /** The camera looks at the place where the truck is after this time. */
  lookAheadSeconds: number;
}

/** Space in front of and behind the visible floor, in meters. */
const DEPTH_MARGIN = 12;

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
  private cutNext = true;

  constructor(private readonly tuning: CameraTuning) {}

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
    this.cutNext = false;

    const pitch = MathUtils.degToRad(tuning.pitchDeg);
    const yaw = MathUtils.degToRad(tuning.yawDeg);
    camera.position.set(
      focus.x + Math.sin(yaw) * Math.cos(pitch) * tuning.distance,
      focus.y + Math.sin(pitch) * tuning.distance,
      focus.z + Math.cos(yaw) * Math.cos(pitch) * tuning.distance
    );
    camera.rotation.set(-pitch, yaw, 0, "YXZ");

    const texel = tuning.viewHeight / ART_H;
    const border = pixelated ? ART_BORDER : 0;
    camera.top = texel * (ART_H / 2 + border);
    camera.bottom = -camera.top;
    camera.right = texel * (ART_W / 2 + border);
    camera.left = -camera.right;
    // AIDEV-NOTE: RenderPixelatedPass finds edges with a fixed share of the depth range. Keep the range small.
    const reach =
      tuning.viewHeight / 2 / Math.max(0.2, Math.tan(pitch)) + DEPTH_MARGIN;
    camera.near = tuning.distance - reach;
    camera.far = tuning.distance + reach;
    camera.updateProjectionMatrix();

    this.snapError.set(0, 0);
    if (pixelated) this.snap(texel);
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
