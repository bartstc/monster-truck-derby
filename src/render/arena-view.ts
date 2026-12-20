import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  DataTexture,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NearestFilter,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

import neonNight from "@/data/palettes/neon-night.json";
import { type ArenaData, type RampData } from "@/sim/arena";

/** The size of one floor tile in meters. The tiles show the speed of the truck. */
const TILE = 5;
/** The thickness of the neon line on top of the walls in meters. */
const NEON_LINE = 0.25;

const createTileTexture = (repeat: number): DataTexture => {
  const { violet, navy } = neonNight.ramps;
  const texels = [violet[0], navy[0], navy[0], violet[0]].flatMap((hex) => {
    const rgb = new Color(hex).getHex(SRGBColorSpace);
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
  readonly floorMaterial: Material;
  private readonly geometries: BufferGeometry[] = [];
  private readonly materials: Material[] = [];
  private readonly tiles: DataTexture;

  constructor(arena: ArenaData) {
    const size = arena.halfSize * 2;
    this.tiles = createTileTexture(size / (TILE * 2));
    this.floorMaterial = this.material(
      new MeshLambertMaterial({ map: this.tiles })
    );
    const { navy, magenta, cyan } = neonNight.ramps;
    const wall = this.color(navy[1]);
    const ramp = this.color(magenta[0]);
    const block = this.color(cyan[0]);
    const neonX = this.material(new MeshBasicMaterial({ color: magenta[1] }));
    const neonZ = this.material(new MeshBasicMaterial({ color: cyan[1] }));

    this.floor = this.add(
      new PlaneGeometry(size, size),
      this.floorMaterial,
      0,
      0,
      0
    );
    this.floor.rotation.x = -Math.PI / 2;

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
      const line = side * (arena.halfSize + NEON_LINE / 2);
      const top = height + NEON_LINE / 2;
      this.add(
        new BoxGeometry(NEON_LINE, NEON_LINE, size),
        neonX,
        line,
        top,
        0
      );
      this.add(
        new BoxGeometry(size, NEON_LINE, NEON_LINE),
        neonZ,
        0,
        top,
        line
      );
    }

    for (const data of arena.ramps) {
      const mesh = this.add(createRampGeometry(data), ramp, data.x, 0, data.z);
      mesh.rotation.y = data.yawRad;
    }

    for (const data of arena.blocks) {
      this.add(
        new BoxGeometry(
          data.halfWidth * 2,
          data.halfHeight * 2,
          data.halfLength * 2
        ),
        block,
        data.x,
        data.halfHeight,
        data.z
      );
    }
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.tiles.dispose();
  }

  private color(color: string): Material {
    return this.material(new MeshLambertMaterial({ color }));
  }

  private material(material: Material): Material {
    this.materials.push(material);
    return material;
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
