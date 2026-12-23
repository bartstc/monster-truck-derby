import {
  type BufferGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";

import obstacles from "@/data/obstacles.json";
import { type ArenaData } from "@/sim/arena";
import { DT } from "@/sim/constants";
import { createBarrelStates } from "@/sim/obstacles/barrels";
import { type BarrelState, type SimState } from "@/sim/types";

import {
  createBarrelStripes,
  createExplosiveBarrelShape,
} from "./obstacle-geometry";
import { type Ramps } from "./paint-map";
import { SURFACE_ID, type SurfaceMaterials } from "./surface-materials";

const HIDDEN = new Matrix4().makeScale(0, 0, 0);
/** The blink of a lit barrel. */
const BLINK_TICKS = Math.round(0.07 / DT);
const UNIT = new Vector3(1, 1, 1);
/** The stripes on the floor disappear when the barrel is farther than this from its first place, in m. */
const STRIPES_REACH = 1;

/** The explosive barrels. Each barrel has a normal and a bright shape, and stripes on the floor at its first place. */
export class BarrelsView {
  readonly object = new Group();
  private readonly geometries: BufferGeometry[];
  private readonly meshes: InstancedMesh[];
  /** The first place of each barrel. */
  private readonly homes: readonly BarrelState[];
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
    this.homes = createBarrelStates(arena, 0);
    const count = this.homes.length;
    this.geometries = [
      createExplosiveBarrelShape(colors, false),
      createExplosiveBarrelShape(colors, true),
      createBarrelStripes(colors),
    ].map((shape) => shape.translate(0, -obstacles.traps.barrel.height / 2, 0));
    this.meshes = this.geometries.map((geometry) => {
      const mesh = new InstancedMesh(geometry, material, count);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    });
    this.object.add(...this.meshes);
    this.object.visible = count > 0;
  }

  update(
    prev: Readonly<SimState>,
    { barrels }: Readonly<SimState>,
    alpha: number
  ): void {
    if (barrels.length === 0) return;
    const [normal, bright, stripes] = this.meshes;
    for (let i = 0; i < barrels.length; i++) {
      const { pos, rot, phase, fuseTicks } = barrels[i];
      const blink =
        phase === "lit" && Math.floor(fuseTicks / BLINK_TICKS) % 2 === 0;
      const from = prev.barrels[i];
      this.position.copy(from.pos).lerp(this.target.copy(pos), alpha);
      this.rotation.copy(from.rot).slerp(this.turn.copy(rot), alpha);
      this.matrix.compose(this.position, this.rotation, UNIT);
      normal.setMatrixAt(i, phase === "gone" || blink ? HIDDEN : this.matrix);
      bright.setMatrixAt(i, blink ? this.matrix : HIDDEN);
      const home = this.homes[i].pos;
      const atHome =
        phase !== "gone" && this.target.distanceTo(home) < STRIPES_REACH;
      this.matrix.makeTranslation(home.x, home.y, home.z);
      stripes.setMatrixAt(i, atHome ? this.matrix : HIDDEN);
    }
    normal.instanceMatrix.needsUpdate = true;
    bright.instanceMatrix.needsUpdate = true;
    stripes.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const mesh of this.meshes) mesh.dispose();
  }
}
