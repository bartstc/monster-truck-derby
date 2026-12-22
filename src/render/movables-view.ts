import {
  type BufferGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
} from "three";

import obstacles from "@/data/obstacles.json";
import { crusherHeight } from "@/lib/crusher";
import { type ArenaData } from "@/sim/arena";
import { type SimState } from "@/sim/types";

import {
  CAR_PAINTS,
  carPaint,
  createCarShape,
  createCrusherPlateGeometry,
  createFlatCarShape,
  MOVABLE_SHAPES,
} from "./obstacle-geometry";
import { type Ramps } from "./paint-map";
import { SURFACE_ID, type SurfaceMaterials } from "./surface-materials";

const SIZES: Record<string, { halfHeight: number }> = obstacles.movables;

/** One mesh for all movables of one type and paint. `slots` has their indices in `SimState.movables`. */
interface Batch {
  mesh: InstancedMesh;
  slots: readonly number[];
  /** Undefined when the shape is for both states. */
  crushed?: boolean;
}

const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const UNIT = new Vector3(1, 1, 1);

/** The obstacles that move: the cars, the light objects and the plate of the crusher. */
export class MovablesView {
  readonly object = new Group();
  private readonly geometries: BufferGeometry[] = [];
  private readonly batches: Batch[] = [];
  private readonly plate: Mesh | null = null;
  private readonly matrix = new Matrix4();
  private readonly position = new Vector3();
  private readonly target = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly turn = new Quaternion();

  constructor(arena: ArenaData, colors: Ramps, surfaces: SurfaceMaterials) {
    const material = surfaces.create({
      id: SURFACE_ID.prop,
      vertexColors: true,
    });
    const movables = arena.movables ?? [];
    const slotsOf = (type: string): number[] =>
      movables.flatMap((movable, i) => (movable.type === type ? [i] : []));

    const cars = slotsOf("car");
    const { halfHeight } = SIZES.car;
    for (let paint = 0; paint < CAR_PAINTS; paint++) {
      const slots = cars.filter((_, i) => i % CAR_PAINTS === paint);
      if (slots.length === 0) continue;
      const tones = carPaint(colors, paint);
      const whole = createCarShape(tones, colors);
      const flat = createFlatCarShape(tones, colors);
      this.add(whole.translate(0, -halfHeight, 0), material, slots, false);
      this.add(
        flat.translate(0, -halfHeight * obstacles.crush.heightShare, 0),
        material,
        slots,
        true
      );
    }
    for (const [type, createShape] of Object.entries(MOVABLE_SHAPES)) {
      const slots = slotsOf(type);
      if (slots.length === 0) continue;
      const height = SIZES[type].halfHeight;
      this.add(createShape(colors).translate(0, -height, 0), material, slots);
    }

    if (arena.crusher) {
      const geometry = createCrusherPlateGeometry(arena.crusher, colors);
      this.geometries.push(geometry);
      this.plate = new Mesh(geometry, material);
      this.plate.position.set(arena.crusher.x, 0, arena.crusher.z);
      this.plate.castShadow = true;
      this.plate.receiveShadow = true;
      this.object.add(this.plate);
    }
  }

  /** `seconds` is the time of the match. */
  update(
    prev: Readonly<SimState>,
    curr: Readonly<SimState>,
    alpha: number,
    seconds: number
  ): void {
    for (const { mesh, slots, crushed } of this.batches) {
      for (let i = 0; i < slots.length; i++) {
        const from = prev.movables[slots[i]];
        const to = curr.movables[slots[i]];
        if (crushed !== undefined && crushed !== to.crushed) {
          mesh.setMatrixAt(i, HIDDEN);
          continue;
        }
        this.target.copy(to.pos);
        this.position.copy(from.pos).lerp(this.target, alpha);
        this.turn.copy(to.rot);
        this.rotation.copy(from.rot).slerp(this.turn, alpha);
        this.matrix.compose(this.position, this.rotation, UNIT);
        mesh.setMatrixAt(i, this.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.plate) {
      this.plate.position.y = crusherHeight(
        Math.max(0, seconds),
        obstacles.crusher
      );
    }
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const { mesh } of this.batches) mesh.dispose();
  }

  private add(
    geometry: BufferGeometry,
    material: Material,
    slots: readonly number[],
    crushed?: boolean
  ): void {
    const mesh = new InstancedMesh(geometry, material, slots.length);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // The instances move, so their common bounds change in each frame.
    mesh.frustumCulled = false;
    this.geometries.push(geometry);
    this.batches.push({ mesh, slots, crushed });
    this.object.add(mesh);
  }
}
