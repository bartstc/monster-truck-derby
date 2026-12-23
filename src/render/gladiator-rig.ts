import {
  type Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Vector3,
} from "three";

import { DT } from "@/sim/constants";
import { outerSideOf } from "@/sim/powers/blades";
import { type TruckState } from "@/sim/types";
import { type BladesTuning } from "@/sim/vehicle/truck";

import {
  createBladeBarGeometry,
  createBladeGeometry,
  edgeAt,
} from "./gladiator-geometry";
import { flat } from "./junkburner-geometry";
import { TRUCK_ORDER } from "./layers";
import { type BodySize, MeshBuilder } from "./mesh-builder";
import { type PaintAtlas, type Ramps } from "./paint-map";

/** The hinge of the left blade at rest: along the side, below the window. In m. */
const REST = { x: 1.08, y: 0.5 } as const;
/** The height of the blade when it is out. */
const OUT_Y = 0.42;
/** The width of the blade at rest, in m. */
const REST_WIDTH = 0.5;
/** At rest the blade hangs down a little, and its point stays above the rear tire. In rad. */
const REST_RAD = -0.25;
/** The start of the bar in the body, in m. */
const BAR_X = 0.8;
/** The position in the warning, as a share of the way out. It shows 0.2 m of each blade. */
const WARNING_SHARE = 0.18;
/** All times are in ticks. */
const OUT_TICKS = 6;
const IN_TICKS = 9;
const SHAKE_TICKS = 36;
const SHAKE_RAD = 0.07;
const LIGHT_TICKS = 30;
/** The light runs in this share of its interval. */
const LIGHT_SHARE = 0.6;
const LIGHT_LENGTH = 0.4;
/** The part of the curve under the light. It gives the angle of the light. */
const LIGHT_STEP = 0.12;
/** The trail behind each blade shows above this speed, in m/s. */
const TRAIL_SPEED = 15;
const TRAIL_LENGTH = 1.5;

interface Side {
  sign: 1 | -1;
  blade: Mesh;
  bar: Mesh;
  light: Mesh;
  trail: Mesh;
}

/** The blades, the bars that hold them, the light on the edges and the trails. Only visual. */
export class GladiatorRig {
  readonly object = new Object3D();
  /** The parts with the paint of the truck. */
  readonly painted: Mesh[];
  /** True in the warning, and while the blades are out. */
  warning = false;
  out = false;
  /** True in the one frame in which the blades start to go in. */
  closed = false;
  /** The place of the sparks on the left side, relative to the truck. */
  readonly edge = new Vector3();

  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly activeTicks: number;
  private readonly warningTicks: number;
  private readonly outerX: number;
  private readonly sides: readonly Side[];
  private readonly lightMaterial: MeshBasicMaterial;
  private readonly trailMaterial: MeshBasicMaterial;
  private endTick = -Infinity;
  private share = 0;
  private shareFrom = 0;

  constructor(
    size: BodySize,
    ramps: Ramps,
    atlas: PaintAtlas,
    material: Material,
    private readonly blades: BladesTuning
  ) {
    const { length, reach } = blades;
    this.activeTicks = Math.round(blades.activeSeconds / DT);
    this.warningTicks = Math.round(blades.telegraphSeconds / DT);
    this.outerX = outerSideOf(size);
    this.lightMaterial = new MeshBasicMaterial({ color: ramps.bone[0] });
    this.trailMaterial = new MeshBasicMaterial({ color: ramps.chrome[1] });
    const blade = createBladeGeometry(ramps, atlas, length, reach);
    const bar = createBladeBarGeometry(ramps, atlas);
    const light = new MeshBuilder(atlas);
    light.block({
      x: [-0.12, 0.14],
      y: [0.02, 0.09],
      z: [-LIGHT_LENGTH / 2, LIGHT_LENGTH / 2],
      tones: flat(ramps.bone[0]),
    });
    const trail = new MeshBuilder(atlas);
    trail.block({
      x: [-0.08, 0.08],
      y: [-0.03, 0.03],
      z: [-TRAIL_LENGTH, 0],
      tones: flat(ramps.chrome[1]),
    });
    const lightGeometry = light.build();
    const trailGeometry = trail.build();
    this.sides = ([1, -1] as const).map((sign) => ({
      sign,
      blade: new Mesh(blade, material),
      bar: new Mesh(bar, material),
      light: new Mesh(lightGeometry, this.lightMaterial),
      trail: new Mesh(trailGeometry, this.trailMaterial),
    }));
    this.painted = this.sides.flatMap((side) => [side.blade, side.bar]);
    for (const mesh of this.painted) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.renderOrder = TRUCK_ORDER;
    }
    for (const side of this.sides) {
      side.light.visible = false;
      side.trail.visible = false;
      this.object.add(side.blade, side.bar, side.light, side.trail);
    }
  }

  update(
    { powerTicks, speed }: Readonly<TruckState>,
    wreck: boolean,
    alpha: number,
    tick: number
  ): void {
    const on = !wreck && powerTicks > 0;
    // The ticks since the start of the active time. It is negative in the warning.
    const elapsed = this.activeTicks - powerTicks + alpha;
    this.closed = this.out && !on && !wreck;
    this.warning = on && powerTicks > this.activeTicks;
    this.out = on && !this.warning;

    if (on) {
      if (this.warning) {
        const start = 1 + elapsed / this.warningTicks;
        this.share = WARNING_SHARE * Math.min(1, start * 3);
      } else {
        this.share = MathUtils.lerp(
          WARNING_SHARE,
          1,
          Math.min(1, elapsed / OUT_TICKS)
        );
      }
      this.shareFrom = this.share;
      this.endTick = tick;
    } else {
      const back = Math.min(1, (tick - this.endTick) / IN_TICKS);
      this.share = this.shareFrom * (1 - back);
    }
    const shaking = this.warning || (this.out && powerTicks < SHAKE_TICKS);
    const shake = shaking ? (tick % 4 < 2 ? SHAKE_RAD : -SHAKE_RAD) : 0;
    this.place(shake);
    this.shine(elapsed);
    const fast = this.out && elapsed > OUT_TICKS && speed > TRAIL_SPEED;
    for (const { trail } of this.sides) trail.visible = fast;
  }

  dispose(): void {
    const [{ blade, bar, light, trail }] = this.sides;
    for (const mesh of [blade, bar, light, trail]) mesh.geometry.dispose();
    this.lightMaterial.dispose();
    this.trailMaterial.dispose();
  }

  /** Moves the blades between the sides of the body (0) and the place of their hit boxes (1). */
  private place(shake: number): void {
    const { share, blades, edge } = this;
    const x = MathUtils.lerp(REST.x, this.outerX, share);
    const y = MathUtils.lerp(REST.y, OUT_Y, share);
    const width = MathUtils.lerp(REST_WIDTH / blades.reach, 1, share);
    const angle = (1 - share) * REST_RAD + shake;
    const middle = edgeAt(0.5, blades.length, blades.reach, edge).x * width;
    edge.set(x + Math.cos(angle) * middle, y + Math.sin(angle) * middle, 0);
    const point = edgeAt(1, blades.length, blades.reach, this.to);
    for (const { sign, blade, bar, trail } of this.sides) {
      blade.position.set(sign * x, y, 0);
      blade.scale.x = width;
      blade.rotation.z = sign > 0 ? angle : Math.PI - angle;
      bar.position.set(sign * BAR_X, y - 0.02, 0);
      bar.scale.x = x - BAR_X;
      // A negative scale would turn the faces inside out.
      bar.rotation.y = sign > 0 ? 0 : Math.PI;
      trail.position.set(sign * (x + point.x * width), y, point.z);
    }
  }

  /** A short light runs along the curved edge, from the front to the point. */
  private shine(elapsed: number): void {
    const { blades, from, to } = this;
    const { length, reach } = blades;
    const phase = (elapsed % LIGHT_TICKS) / LIGHT_TICKS / LIGHT_SHARE;
    const visible = this.out && elapsed > OUT_TICKS && phase < 1;
    if (visible) {
      const start = phase * (1 - LIGHT_STEP);
      edgeAt(start, length, reach, from);
      edgeAt(start + LIGHT_STEP, length, reach, to);
    }
    for (const { sign, light } of this.sides) {
      light.visible = visible;
      if (!visible) continue;
      light.position.set(
        sign * (this.outerX + (from.x + to.x) / 2 - 0.05),
        OUT_Y + 0.02,
        (from.z + to.z) / 2
      );
      light.rotation.y = -sign * Math.atan2(to.x - from.x, from.z - to.z);
    }
  }
}
