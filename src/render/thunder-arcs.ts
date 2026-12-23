import {
  BoxGeometry,
  Color,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from "three";

import { EFFECT_LAYER } from "./layers";
import { type BodySize, MODEL_HALF_SIZE, type Point } from "./mesh-builder";
import { type Ramps } from "./paint-map";
import {
  THUNDER_COIL_TOP,
  THUNDER_CORE_TOP,
  THUNDER_FRONT_TOP,
} from "./thunder-geometry";

/** The arcs jump to new places after this many ticks, in steps of `STEP`. */
const TICKS_PER_JUMP = 3;
const STEP = 0.14;
const SEGMENTS = 7;
/** The end of the long arcs, on the ram. */
const RAM: Point = [1.0, 0.15, 2.76];

interface Arc {
  from: Point;
  to: Point;
  /** The largest number of steps that a corner moves away from the line. */
  jitter: number;
  thickness: number;
  color: "volt" | "cyan";
}

const mirror = ([x, y, z]: Point): Point => [-x, y, z];

const toRam = { to: RAM, jitter: 3, thickness: 0.11, color: "volt" } as const;
const toCoil = { jitter: 1, thickness: 0.09, color: "cyan" } as const;
/** In meters, before the scale of the chassis. */
const ARCS: readonly Arc[] = [
  { ...toRam, from: THUNDER_COIL_TOP },
  { ...toRam, from: mirror(THUNDER_COIL_TOP), to: mirror(RAM) },
  { ...toCoil, from: THUNDER_COIL_TOP, to: mirror(THUNDER_COIL_TOP) },
  { ...toCoil, from: THUNDER_CORE_TOP, to: THUNDER_COIL_TOP },
  { ...toCoil, from: THUNDER_CORE_TOP, to: mirror(THUNDER_COIL_TOP) },
  { ...toCoil, from: THUNDER_FRONT_TOP, to: mirror(THUNDER_FRONT_TOP) },
];

const FORWARD = new Vector3(0, 0, 1);

// AIDEV-NOTE: Boxes and not lines, because WebGL draws each line 1 pixel wide.
/** Thunder: thick stepped arcs between the rear coils, between the front coils, and from the side coils to the ram, while the power is loaded. */
export class ThunderArcs {
  readonly object: InstancedMesh;
  private readonly geometry = new BoxGeometry(1, 1, 1);
  private readonly material = new MeshBasicMaterial();
  private readonly size: BodySize;
  private jump = -1;
  // Scratch objects
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly center = new Vector3();
  private readonly direction = new Vector3();
  private readonly scale = new Vector3();
  private readonly turn = new Quaternion();
  private readonly matrix = new Matrix4();

  constructor(size: BodySize, ramps: Ramps) {
    this.size = size;
    this.object = new InstancedMesh(
      this.geometry,
      this.material,
      ARCS.length * SEGMENTS
    );
    const volt = new Color(ramps.volt[1]);
    const cyan = new Color(ramps.cyan[2]);
    for (let i = 0; i < this.object.count; i++) {
      const { color } = ARCS[Math.floor(i / SEGMENTS)];
      this.object.setColorAt(i, color === "volt" ? volt : cyan);
    }
    this.object.frustumCulled = false;
    this.object.visible = false;
    this.object.layers.set(EFFECT_LAYER);
  }

  update(loaded: boolean, tick: number): void {
    this.object.visible = loaded;
    const jump = Math.floor(tick / TICKS_PER_JUMP);
    if (!loaded || jump === this.jump) return;
    this.jump = jump;
    for (let i = 0; i < ARCS.length; i++) this.shape(ARCS[i], i * SEGMENTS);
    this.object.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.object.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }

  private shape(arc: Arc, first: number): void {
    const { from, to, center, direction, scale, turn, matrix } = this;
    this.place(arc, 0, from);
    for (let i = 1; i <= SEGMENTS; i++) {
      this.place(arc, i, to);
      direction.subVectors(to, from);
      const length = direction.length();
      turn.setFromUnitVectors(FORWARD, direction.divideScalar(length));
      center.addVectors(from, to).multiplyScalar(0.5);
      // A little longer, so that the corners have no gaps
      scale.set(arc.thickness, arc.thickness, length + arc.thickness / 2);
      this.object.setMatrixAt(
        first + i - 1,
        matrix.compose(center, turn, scale)
      );
      from.copy(to);
    }
  }

  /** Corner `index` of the arc. The two ends do not move. */
  private place({ from, to, jitter }: Arc, index: number, out: Vector3): void {
    const share = index / SEGMENTS;
    const reach = index === 0 || index === SEGMENTS ? 0 : jitter;
    const { halfWidth, halfHeight, halfLength } = this.size;
    // AIDEV-NOTE: Visual randomness only, so `Math.random` is correct here.
    out.set(
      (MathUtils.lerp(from[0], to[0], share) * halfWidth) / MODEL_HALF_SIZE.x +
        MathUtils.randInt(-reach, reach) * STEP,
      (MathUtils.lerp(from[1], to[1], share) * halfHeight) / MODEL_HALF_SIZE.y +
        MathUtils.randInt(-reach, reach) * STEP,
      (MathUtils.lerp(from[2], to[2], share) * halfLength) / MODEL_HALF_SIZE.z
    );
  }
}
