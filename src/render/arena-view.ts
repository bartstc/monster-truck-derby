import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  PlaneGeometry,
  RingGeometry,
} from "three";

import {
  type ProfilePoint,
  revolveProfile,
  roundArenaProfile,
  roundFloorHeight,
} from "@/lib/round-arena";
import { type ArenaData, type RampData } from "@/sim/arena";

import { createLitter, type LitterData } from "./litter";
import {
  BLOCK_LOOKS,
  createCrusherFrameGeometry,
  createPipeGeometry,
  createPitGeometry,
  createSpikesGeometry,
  RAMP_LOOKS,
} from "./obstacle-geometry";
import { type Ramps } from "./paint-map";
import {
  SURFACE_ID,
  type SurfaceExtension,
  type SurfaceMaterials,
} from "./surface-materials";

/** The light edge on top of the walls, in meters. */
const CAP_WIDTH = 0.5;
const CAP_HEIGHT = 0.12;
/** The ground behind the walls. It is larger than each view. In meters. */
const OUTER_SIZE = 300;
const OUTER_Y = -0.05;
/** The segments of the circle of a round arena. */
const ROUND_STEPS = 64;

/** A wedge that goes up toward +Z. */
const createRampGeometry = (ramp: RampData): BufferGeometry => {
  const geometry = new BoxGeometry(ramp.width, ramp.height, ramp.length);
  geometry.translate(0, ramp.height / 2, 0);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    if (position.getZ(i) < 0) position.setY(i, 0);
  }
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  flat.computeVertexNormals();
  return flat;
};

/** The valley, the flat floor, the bank and the wall, from the profile that the sim uses. The normals are smooth. */
const createRoundGeometry = (profile: ProfilePoint[]): BufferGeometry => {
  const circle = Array.from({ length: ROUND_STEPS }, (_, i) => ({
    cos: Math.cos((i * Math.PI * 2) / ROUND_STEPS),
    sin: Math.sin((i * Math.PI * 2) / ROUND_STEPS),
  }));
  const { vertices, indices } = revolveProfile(profile, circle);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  return geometry;
};

/** The `structure` colors of a palette. */
export interface StructureColors {
  wall: string;
  cap: string;
  obstacle: string;
}

/** The static arena, from simple shapes. */
export class ArenaView {
  readonly object = new Group();
  readonly floor: Mesh;
  readonly outerGround: Mesh;
  private readonly geometries: BufferGeometry[] = [];

  constructor(
    arena: ArenaData,
    structure: StructureColors,
    outerGround: string,
    private readonly surfaces: SurfaceMaterials,
    ground: SurfaceExtension,
    litter: LitterData,
    /** All ramps of the palette, for the art of the obstacles. */
    colors: Ramps
  ) {
    const wall = this.color(structure.wall);
    const obstacle = this.color(structure.obstacle);
    const floorMaterial = surfaces.create({
      id: SURFACE_ID.ground,
      extension: ground,
    });
    const outerMaterial = surfaces.create({
      id: SURFACE_ID.ground,
      color: outerGround,
    });
    if (arena.round) {
      const { radius, bankHeight } = arena.round;
      this.floor = this.add(
        createRoundGeometry(
          roundArenaProfile(arena.round, bankHeight + arena.wall.visibleHeight)
        ),
        floorMaterial,
        0,
        0,
        0
      );
      // The outside of the bank: a wall down to the ground behind it, with a light edge on top.
      const outside = radius + CAP_WIDTH;
      const top = bankHeight + arena.wall.visibleHeight;
      this.add(
        new CylinderGeometry(
          outside,
          outside,
          top - OUTER_Y,
          ROUND_STEPS,
          1,
          true
        ),
        wall,
        0,
        (top + OUTER_Y) / 2,
        0
      );
      this.add(
        new RingGeometry(radius, outside, ROUND_STEPS).rotateX(-Math.PI / 2),
        this.color(structure.cap),
        0,
        top,
        0
      );
      this.outerGround = this.add(
        new RingGeometry(radius, OUTER_SIZE / 2, ROUND_STEPS),
        outerMaterial,
        0,
        OUTER_Y,
        0
      );
    } else {
      const { halfSize, halfLength = halfSize } = arena;
      this.floor = this.add(
        new PlaneGeometry(halfSize * 2, halfLength * 2).rotateX(-Math.PI / 2),
        floorMaterial,
        0,
        0,
        0
      );
      this.outerGround = this.add(
        new PlaneGeometry(OUTER_SIZE, OUTER_SIZE),
        outerMaterial,
        0,
        OUTER_Y,
        0
      );
      this.addWalls(halfSize, halfLength, arena.wall, wall, structure.cap);
    }
    this.outerGround.rotation.x = -Math.PI / 2;

    const painted = surfaces.create({
      id: SURFACE_ID.arena,
      vertexColors: true,
    });
    for (const data of arena.ramps) {
      const look = RAMP_LOOKS[data.look ?? ""];
      const mesh = this.add(
        look ? look(data, colors) : createRampGeometry(data),
        look ? painted : obstacle,
        data.x,
        0,
        data.z
      );
      mesh.rotation.y = data.yawRad;
    }

    for (const data of arena.blocks) {
      const look = BLOCK_LOOKS[data.look ?? ""];
      if (look) {
        this.add(look(data, colors), painted, data.x, 0, data.z);
        continue;
      }
      this.add(
        new BoxGeometry(
          data.halfWidth * 2,
          data.halfHeight * 2,
          data.halfLength * 2
        ),
        obstacle,
        data.x,
        data.halfHeight,
        data.z
      );
    }

    for (const data of arena.pipes ?? []) {
      const geometry = createPipeGeometry(data, colors);
      this.add(geometry, painted, data.x, 0, data.z).rotation.y = data.yawRad;
    }

    if (arena.crusher) {
      const { x, z } = arena.crusher;
      const posts = arena.blocks.filter(({ look }) => look === "press");
      const top = Math.max(0, ...posts.map((post) => post.halfHeight * 2));
      this.add(
        createCrusherFrameGeometry(arena.crusher, top, colors),
        painted,
        x,
        0,
        z
      );
    }

    this.add(createLitter(arena, litter, colors), painted, 0, 0, 0);

    const { round } = arena;
    const floorAt = (x: number, z: number): number =>
      round ? roundFloorHeight(round, Math.hypot(x, z)) : 0;
    for (const data of arena.pits ?? []) {
      const geometry = createPitGeometry(data, floorAt, colors);
      this.add(geometry, painted, data.x, 0, data.z);
    }
    for (const data of arena.spikes ?? []) {
      const { visibleHeight } = arena.wall;
      const geometry = createSpikesGeometry(data, visibleHeight, colors);
      const mesh = this.add(geometry, painted, data.x, 0, data.z);
      mesh.rotation.y = Math.atan2(data.normalX, data.normalZ);
    }
  }

  /** Four walls with a light edge on top. */
  private addWalls(
    halfX: number,
    halfZ: number,
    { thickness, visibleHeight: height }: ArenaData["wall"],
    wall: Material,
    capColor: string
  ): void {
    const cap = this.color(capColor);
    const top = height + CAP_HEIGHT / 2;
    const sizeZ = (halfZ + thickness) * 2;
    const sizeX = (halfX + thickness) * 2;
    for (const side of [-1, 1]) {
      const x = side * (halfX + thickness / 2);
      const z = side * (halfZ + thickness / 2);
      this.add(
        new BoxGeometry(thickness, height, sizeZ),
        wall,
        x,
        height / 2,
        0
      );
      this.add(
        new BoxGeometry(sizeX, height, thickness),
        wall,
        0,
        height / 2,
        z
      );
      this.add(
        new BoxGeometry(CAP_WIDTH, CAP_HEIGHT, (halfZ + CAP_WIDTH) * 2),
        cap,
        side * (halfX + CAP_WIDTH / 2),
        top,
        0
      );
      this.add(
        new BoxGeometry(halfX * 2, CAP_HEIGHT, CAP_WIDTH),
        cap,
        0,
        top,
        side * (halfZ + CAP_WIDTH / 2)
      );
    }
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
  }

  private color(color: string): Material {
    return this.surfaces.create({ id: SURFACE_ID.arena, color });
  }

  private add(
    geometry: BufferGeometry,
    material: Material,
    x: number,
    y: number,
    z: number
  ): Mesh {
    this.geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.object.add(mesh);
    return mesh;
  }
}
