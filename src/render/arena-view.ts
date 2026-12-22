import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  type ColorRepresentation,
  CylinderGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  RingGeometry,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

import {
  type ProfilePoint,
  revolveProfile,
  type RoundArena,
  roundArenaProfile,
} from "@/lib/round-arena";
import { type ArenaData, type RampData } from "@/sim/arena";

import { type Ramps } from "./paint-map";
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
/** The segments of the circle of a round arena. */
const ROUND_STEPS = 64;

/** The texels on each side of the dirt texture, and its size in meters. */
const DIRT_TEXELS = 128;
const DIRT_METERS = 16;
/** The asphalt texture: 0.125 m for each texel, and a bay of 2.5 m. */
const ASPHALT_TEXELS = 80;
const ASPHALT_METERS = 10;
const BAY_TEXELS = 20;

/** A pseudo-random number from 0 to 1 for a texel. Visual only, and the same in each run. */
const hash = (x: number, y: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const toTexels = (colors: readonly Color[]): number[] =>
  colors.flatMap((color) => {
    const rgb = color.getHex(SRGBColorSpace);
    return [rgb >> 16, (rgb >> 8) & 0xff, rgb & 0xff, 0xff];
  });

const createTexture = (
  texels: number[],
  size: number,
  repeat: number
): DataTexture => {
  const texture = new DataTexture(new Uint8Array(texels), size, size);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.needsUpdate = true;
  return texture;
};

/** Sand with grains of the two nearest tones. It repeats without a seam, because the hash has no edge. */
const createDirtTexture = (
  navy: Ramps[string],
  repeat: number
): DataTexture => {
  const [dark, middle, light] = navy.map((hex) => new Color(hex));
  const colors = Array.from({ length: DIRT_TEXELS ** 2 }, (_, i) => {
    const noise = hash(i % DIRT_TEXELS, Math.floor(i / DIRT_TEXELS));
    return noise < 0.1 ? dark : noise > 0.95 ? light : middle;
  });
  return createTexture(toTexels(colors), DIRT_TEXELS, repeat);
};

/** Asphalt with a row of parking bays and a lane with a dashed yellow line. It repeats every `ASPHALT_METERS`. */
const createAsphaltTexture = (ramps: Ramps, repeat: number): DataTexture => {
  const [dark, middle, light] = ramps.navy.map((hex) => new Color(hex));
  const white = new Color(ramps.chrome[1]);
  const yellow = new Color(ramps.volt[1]);
  const half = ASPHALT_TEXELS / 2;
  const colors = Array.from({ length: ASPHALT_TEXELS ** 2 }, (_, i) => {
    const u = i % ASPHALT_TEXELS;
    const v = Math.floor(i / ASPHALT_TEXELS);
    const noise = hash(u, v);
    const worn = noise > 0.9;
    if (!worn && v < half && (v < 2 || u % BAY_TEXELS < 2)) return white;
    if (!worn && v >= half + 19 && v < half + 21 && u % 40 < 24) return yellow;
    return noise < 0.03 ? dark : noise > 0.985 ? light : middle;
  });
  return createTexture(toTexels(colors), ASPHALT_TEXELS, repeat);
};

const createTileTexture = (
  navy: Ramps[string],
  repeat: number
): DataTexture => {
  const light = new Color(navy[0]);
  const dark = light.clone().multiplyScalar(DARK_TILE);
  return createTexture(toTexels([dark, light, light, dark]), 2, repeat);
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
    ramps: Ramps,
    floorLook: string | undefined,
    private readonly surfaces: SurfaceMaterials,
    floorExtension: SurfaceExtension
  ) {
    const size = arena.halfSize * 2;
    const { navy } = ramps;
    this.tiles =
      floorLook === "asphalt"
        ? createAsphaltTexture(ramps, size / ASPHALT_METERS)
        : floorLook === "dirt"
          ? createDirtTexture(navy, size / DIRT_METERS)
          : createTileTexture(navy, size / (TILE * 2));
    const wall = this.color(navy[1]);
    const cap = this.color(navy[2]);
    const obstacle = this.color(
      new Color(navy[1]).lerp(new Color(navy[2]), OBSTACLE_LIGHT)
    );

    const floorMaterial = surfaces.create({
      id: SURFACE_ID.ground,
      map: this.tiles,
      extension: floorExtension,
    });
    if (arena.round) {
      const round = this.createRound(
        arena,
        arena.round,
        floorMaterial,
        { wall, cap },
        navy[0]
      );
      this.floor = round.floor;
      this.outerGround = round.outerGround;
    } else {
      this.floor = this.add(
        new PlaneGeometry(size, size),
        floorMaterial,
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
        this.add(
          new BoxGeometry(size, CAP_HEIGHT, CAP_WIDTH),
          cap,
          0,
          top,
          line
        );
      }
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

  /** The valley, the flat floor, the bank and the wall, from the profile that the sim uses. */
  private createRound(
    arena: ArenaData,
    round: RoundArena,
    floorMaterial: Material,
    { wall, cap }: { wall: Material; cap: Material },
    groundHex: string
  ): { floor: Mesh; outerGround: Mesh } {
    const circle = Array.from({ length: ROUND_STEPS }, (_, i) => ({
      cos: Math.cos((i * Math.PI * 2) / ROUND_STEPS),
      sin: Math.sin((i * Math.PI * 2) / ROUND_STEPS),
    }));
    const bankStart = round.radius - round.bankWidth;
    const profile = roundArenaProfile(
      round,
      round.bankHeight + arena.wall.visibleHeight
    );
    const size = round.radius * 2;
    const revolve = (points: ProfilePoint[], uv: boolean): Mesh => {
      const { vertices, indices } = revolveProfile(points, circle);
      const indexed = new BufferGeometry();
      indexed.setAttribute("position", new Float32BufferAttribute(vertices, 3));
      indexed.setIndex(new BufferAttribute(indices, 1));
      const flat = indexed.toNonIndexed();
      indexed.dispose();
      flat.computeVertexNormals();
      if (uv) {
        // The same world texture as a flat floor: one repeat for the whole arena.
        const position = flat.getAttribute("position");
        const uvs = new Float32Array(position.count * 2);
        for (let i = 0; i < position.count; i++) {
          uvs[i * 2] = position.getX(i) / size + 0.5;
          uvs[i * 2 + 1] = position.getZ(i) / size + 0.5;
        }
        flat.setAttribute("uv", new BufferAttribute(uvs, 2));
      }
      return this.add(flat, uv ? floorMaterial : cap, 0, 0, 0);
    };
    const floor = revolve(
      profile.filter((point) => point.radius <= bankStart),
      true
    );
    revolve(
      profile.filter((point) => point.radius >= bankStart),
      false
    );
    // The outside of the bank: a wall down to the ground behind it.
    const outsideHeight = round.bankHeight - OUTER_Y;
    this.add(
      new CylinderGeometry(
        round.radius,
        round.radius,
        outsideHeight,
        ROUND_STEPS,
        1,
        true
      ),
      wall,
      0,
      OUTER_Y + outsideHeight / 2,
      0
    );
    const outerGround = this.add(
      new RingGeometry(round.radius, OUTER_SIZE / 2, ROUND_STEPS),
      this.surfaces.create({
        id: SURFACE_ID.ground,
        color: new Color(groundHex).multiplyScalar(DARK_TILE),
      }),
      0,
      OUTER_Y,
      0
    );
    outerGround.rotation.x = -Math.PI / 2;
    return { floor, outerGround };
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
