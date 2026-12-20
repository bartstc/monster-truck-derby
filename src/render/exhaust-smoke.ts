import {
  Color,
  CustomBlending,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  OneFactor,
  Quaternion,
  Vector3,
  ZeroFactor,
} from "three";

import { DT } from "@/sim/constants";
import { type EntityId, type TruckState } from "@/sim/types";

import { EFFECT_LAYER } from "./layers";

/** The `exhaustSmoke` values in `src/data/render.json`. */
export interface SmokeTuning {
  /** Time between two puffs of one pipe. */
  intervalSeconds: number;
  lifeSeconds: number;
  /** The largest radius of a puff in meters. */
  radius: number;
  /** Speeds in m/s: up, and away from the rear of the truck. */
  riseSpeed: number;
  backSpeed: number;
}

/** Enough for 8 trucks. The oldest puffs disappear first. */
export const MAX_PUFFS = 160;
/** Share of the life in which a puff grows. Then it becomes smaller, because pixel art has no soft fade. */
const GROW_SHARE = 0.3;

interface Puff {
  readonly start: Vector3;
  readonly velocity: Vector3;
  bornAt: number;
  radius: number;
}

/** Small puffs behind the exhaust pipes of all trucks, in one draw call. */
export class ExhaustSmoke {
  readonly object: InstancedMesh;
  private readonly geometry = new IcosahedronGeometry(1, 0);
  // No depth, for the same reason as the flames: the outline would make a small puff almost black.
  private readonly material = new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    // Opaque, but the alpha of the picture becomes 0, so that the smoke has no bloom.
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: ZeroFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: ZeroFactor,
  });
  private readonly puffs: Puff[] = Array.from({ length: MAX_PUFFS }, () => ({
    start: new Vector3(),
    velocity: new Vector3(),
    bornAt: -Infinity,
    radius: 0,
  }));
  private readonly nextPuffAt = new Map<EntityId, number>();
  private readonly youngColor: Color;
  private readonly oldColor: Color;
  private next = 0;

  private readonly rotation = new Quaternion();
  private readonly point = new Vector3();
  private readonly scale = new Vector3();
  private readonly matrix = new Matrix4();

  constructor(
    youngColor: string,
    oldColor: string,
    private readonly tuning: SmokeTuning
  ) {
    this.youngColor = new Color(youngColor);
    this.oldColor = new Color(oldColor);
    this.object = new InstancedMesh(this.geometry, this.material, MAX_PUFFS);
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.setColorAt(0, this.youngColor);
    this.object.count = 0;
    this.object.frustumCulled = false;
    this.object.layers.set(EFFECT_LAYER);
  }

  /** Adds puffs at both pipes. `pipe` is the end of the left pipe. The flames replace the smoke during the boost. */
  emit(
    truck: Readonly<TruckState>,
    pipe: Readonly<Vector3>,
    tick: number
  ): void {
    const now = tick * DT;
    if (truck.boostActive || now < (this.nextPuffAt.get(truck.id) ?? 0)) return;
    this.nextPuffAt.set(truck.id, now + this.tuning.intervalSeconds);

    this.rotation.set(truck.rot.x, truck.rot.y, truck.rot.z, truck.rot.w);
    for (let side = -1; side <= 1; side += 2) {
      const puff = this.puffs[this.next];
      // Spreads the sizes evenly, without a random number.
      const variation = (this.next * 0.618) % 1;
      puff.start
        .set(pipe.x * side, pipe.y, pipe.z)
        .applyQuaternion(this.rotation)
        .add(truck.pos);
      puff.velocity
        .set(0, 0, -this.tuning.backSpeed * (0.6 + variation * 0.8))
        .applyQuaternion(this.rotation);
      puff.velocity.y += this.tuning.riseSpeed;
      puff.bornAt = now;
      puff.radius = this.tuning.radius * (0.7 + variation * 0.3);
      this.next = (this.next + 1) % MAX_PUFFS;
    }
  }

  /** Moves the puffs. Call it one time for each frame. */
  update(seconds: number): void {
    const { object, point, scale, matrix } = this;
    let count = 0;
    for (const { start, velocity, bornAt, radius } of this.puffs) {
      const age = Math.max(0, seconds - bornAt);
      const share = age / this.tuning.lifeSeconds;
      if (share >= 1) continue;

      const size =
        share < GROW_SHARE
          ? MathUtils.lerp(0.5, 1, share / GROW_SHARE)
          : 1 - (share - GROW_SHARE) / (1 - GROW_SHARE);
      point.copy(start).addScaledVector(velocity, age);
      matrix.makeTranslation(point).scale(scale.setScalar(size * radius));
      object.setMatrixAt(count, matrix);
      object.setColorAt(count, share < 0.5 ? this.youngColor : this.oldColor);
      count += 1;
    }
    object.count = count;
    object.instanceMatrix.needsUpdate = true;
    if (object.instanceColor) object.instanceColor.needsUpdate = true;
  }

  clear(): void {
    for (const puff of this.puffs) puff.bornAt = -Infinity;
    this.nextPuffAt.clear();
    this.object.count = 0;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.object.dispose();
  }
}
