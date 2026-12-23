import { type BufferGeometry, Group, type Material, Mesh } from "three";

import { roundFloorHeight } from "@/lib/round-arena";
import { type ArenaData, type MoverData } from "@/sim/arena";
import { type MoverPose, moverPose } from "@/sim/obstacles/movers";

import { MOVER_SHAPES } from "./obstacle-geometry";
import { type Ramps } from "./paint-map";
import { box, merge } from "./prop-geometry";
import { SURFACE_ID, type SurfaceMaterials } from "./surface-materials";

/** The crane stands this far behind the wall, and its arm is at this height. In meters. */
const CRANE = { behind: 7, height: 13 };

/** The crane of a wrecking ball, behind the -X wall, where no truck can be. */
const createCrane = (
  { x, z }: MoverData,
  halfSize: number,
  { hazard, ink, chrome }: Ramps
): BufferGeometry => {
  const foot = -halfSize - CRANE.behind;
  const length = x - foot;
  return merge([
    box(ink[0], [4, 1.2, 4], [foot, 0, z]),
    box(hazard[1], [1, CRANE.height, 1], [foot, 0, z]),
    box(
      hazard[0],
      [length + 3, 0.6, 0.8],
      [foot + length / 2, CRANE.height, z]
    ),
    box(chrome[0], [2, 1.6, 2], [foot - 2, CRANE.height - 1, z]),
  ]);
};

/** The obstacles that push trucks. The pose is a function of the match time, so this reads no state. */
export class MoversView {
  readonly object = new Group();
  private readonly geometries: BufferGeometry[] = [];
  private readonly meshes: Mesh[] = [];
  private readonly movers: readonly MoverData[];
  private readonly pose: MoverPose = { x: 0, z: 0, yawRad: 0 };

  constructor(
    private readonly arena: ArenaData,
    colors: Ramps,
    surfaces: SurfaceMaterials
  ) {
    const material = surfaces.create({
      id: SURFACE_ID.prop,
      vertexColors: true,
    });
    this.movers = arena.movers ?? [];
    const shapes = new Map<string, BufferGeometry>();
    for (const mover of this.movers) {
      const { look } = mover;
      const shape = shapes.get(look) ?? MOVER_SHAPES[look](colors);
      if (!shapes.has(look)) this.geometries.push(shape);
      shapes.set(look, shape);
      this.meshes.push(this.add(shape, material));
      if (look !== "wreckingBall") continue;
      const crane = createCrane(mover, arena.halfSize, colors);
      this.geometries.push(crane);
      this.add(crane, material);
    }
    this.update(0);
  }

  /** `seconds` is the time of the match. */
  update(seconds: number): void {
    const { round } = this.arena;
    for (let i = 0; i < this.movers.length; i++) {
      moverPose(this.movers[i], Math.max(0, seconds), this.pose);
      const { x, z, yawRad } = this.pose;
      const y = round ? roundFloorHeight(round, Math.hypot(x, z)) : 0;
      this.meshes[i].position.set(x, y, z);
      this.meshes[i].rotation.y = yawRad;
    }
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
  }

  private add(geometry: BufferGeometry, material: Material): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.object.add(mesh);
    return mesh;
  }
}
