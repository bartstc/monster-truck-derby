import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  type ColorRepresentation,
  DataTexture,
  Group,
  type Material,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

import neonNight from "@/data/palettes/neon-night.json";
import { type ArenaData, type RampData } from "@/sim/arena";

import {
  SURFACE_ID,
  type SurfaceExtension,
  type SurfaceMaterials,
} from "./surface-materials";

/** The size of one floor tile in meters. The tiles show the speed of the truck. */
const TILE = 5;
/** Brightness of a dark tile. A darker navy stays blue under a lamp, but ink becomes violet. */
const DARK_TILE = 0.4;
/** Ramps and blocks are between the second and the third navy. 1 is the third. */
const OBSTACLE_LIGHT = 0.6;
/** The light edge on top of the walls, in meters. */
const CAP_WIDTH = 0.5;
const CAP_HEIGHT = 0.12;
/** The ground behind the walls. It is larger than each view. In meters. */
const OUTER_SIZE = 300;
const OUTER_Y = -0.05;

const createTileTexture = (repeat: number): DataTexture => {
  const light = new Color(neonNight.ramps.navy[0]);
  const dark = light.clone().multiplyScalar(DARK_TILE);
  const texels = [dark, light, light, dark].flatMap((color) => {
    const rgb = color.getHex(SRGBColorSpace);
    return [rgb >> 16, (rgb >> 8) & 0xff, rgb & 0xff, 0xff];
  });
  const texture = new DataTexture(new Uint8Array(texels), 2, 2);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.needsUpdate = true;
  return texture;
};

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

/** The static arena, from simple shapes. */
export class ArenaView {
  readonly object = new Group();
  readonly floor: Mesh;
  readonly outerGround: Mesh;
  private readonly geometries: BufferGeometry[] = [];
  private readonly tiles: DataTexture;

  constructor(
    arena: ArenaData,
    private readonly surfaces: SurfaceMaterials,
    floorExtension: SurfaceExtension
  ) {
    const size = arena.halfSize * 2;
    this.tiles = createTileTexture(size / (TILE * 2));
    const { navy } = neonNight.ramps;
    const wall = this.color(navy[1]);
    const cap = this.color(navy[2]);
    const obstacle = this.color(
      new Color(navy[1]).lerp(new Color(navy[2]), OBSTACLE_LIGHT)
    );

    this.floor = this.add(
      new PlaneGeometry(size, size),
      surfaces.create({
        id: SURFACE_ID.ground,
        map: this.tiles,
        extension: floorExtension,
      }),
      0,
      0,
      0
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.outerGround = this.add(
      new PlaneGeometry(OUTER_SIZE, OUTER_SIZE),
      surfaces.create({
        id: SURFACE_ID.ground,
        color: new Color(navy[0]).multiplyScalar(DARK_TILE),
      }),
      0,
      OUTER_Y,
      0
    );
    this.outerGround.rotation.x = -Math.PI / 2;

    const { thickness, visibleHeight: height } = arena.wall;
    const offset = arena.halfSize + thickness / 2;
    const outer = size + thickness * 2;
    for (const side of [-1, 1]) {
      this.add(
        new BoxGeometry(thickness, height, outer),
        wall,
        side * offset,
        height / 2,
        0
      );
      this.add(
        new BoxGeometry(outer, height, thickness),
        wall,
        0,
        height / 2,
        side * offset
      );
      const line = side * (arena.halfSize + CAP_WIDTH / 2);
      const top = height + CAP_HEIGHT / 2;
      this.add(
        new BoxGeometry(CAP_WIDTH, CAP_HEIGHT, size + CAP_WIDTH * 2),
        cap,
        line,
        top,
        0
      );
      this.add(new BoxGeometry(size, CAP_HEIGHT, CAP_WIDTH), cap, 0, top, line);
    }

    for (const data of arena.ramps) {
      const mesh = this.add(
        createRampGeometry(data),
        obstacle,
        data.x,
        0,
        data.z
      );
      mesh.rotation.y = data.yawRad;
    }

    for (const data of arena.blocks) {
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
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    this.tiles.dispose();
  }

  private color(color: ColorRepresentation): Material {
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
