import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  MathUtils,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

import { type TruckTuning } from "@/sim/vehicle/truck";

import { type PaintArea, type PaintAtlas, type Ramps } from "./paint-map";

type BodySize = TruckTuning["body"];
type Face = "front" | "back" | "left" | "right" | "top" | "bottom";
type Point = readonly [number, number, number];

/** Dark, middle and light color of one material. */
type Tones = readonly [string, string, string];

/** A box. The `top` values make the upper rectangle different from the lower one. */
interface Block {
  x: readonly [number, number];
  y: readonly [number, number];
  z: readonly [number, number];
  tones: Tones;
  topX?: readonly [number, number];
  topZ?: readonly [number, number];
  /** The height of the top at the front. The default is `y[1]`. */
  topFrontY?: number;
  /** The paint map of a face. Other faces get a flat tone. */
  paint?: Partial<Record<Face, string>>;
}

/** One cut through the body: the left outline, from the lower edge to the top. */
interface Section {
  z: number;
  outline: readonly (readonly [number, number])[];
}

/** Projects a paint map on a surface. `u` goes from the first to the second z, `v` from the top. */
interface Projection {
  map: string;
  z: readonly [number, number];
  /** The heights for a side, or the half width for a top. */
  across: readonly [number, number];
}

/** A curved surface through sections from the front to the rear, on both sides of the truck. */
interface Shell {
  sections: readonly Section[];
  /** The surface between two points of the outline. */
  strips: readonly (string | Projection)[];
  /** The surface between the two last points of the outline. */
  top: string | Projection;
}

/** The chassis that the parts below are made for. Other sizes scale them. */
const MODEL_HALF_SIZE = { x: 1.1, y: 0.45, z: 2.35 };
const WHITE = "#ffffff";
const TIRE_SIDES = 14;
const TREAD_BLOCKS = 7;
const SPOKES = 5;
/** Faces that meet at a smaller angle look like one curved surface. */
const CREASE_ANGLE = 0.45;

/** Collects flat faces with a color and a paint area. */
class MeshBuilder {
  /** Moves each new point. */
  readonly transform = new Matrix4();
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly uvs: number[] = [];
  private readonly color = new Color();
  private readonly point = new Vector3();

  constructor(private readonly atlas: PaintAtlas) {}

  block(block: Block): void {
    const [x0, x1] = block.x;
    const [y0, y1] = block.y;
    const [z0, z1] = block.z;
    const [tx0, tx1] = block.topX ?? block.x;
    const [tz0, tz1] = block.topZ ?? block.z;
    const front = block.topFrontY ?? y1;

    const low = {
      backRight: [x0, y0, z0],
      backLeft: [x1, y0, z0],
      frontRight: [x0, y0, z1],
      frontLeft: [x1, y0, z1],
    } as const;
    const high = {
      backRight: [tx0, y1, tz0],
      backLeft: [tx1, y1, tz0],
      frontRight: [tx0, front, tz1],
      frontLeft: [tx1, front, tz1],
    } as const;

    const add = (face: Face, corners: readonly Point[], tone: number) => {
      const map = block.paint?.[face];
      if (map) this.paintedQuad(corners, map, face === "right");
      else this.quad(corners, block.tones[tone]);
    };
    // +X is the left side of the truck. The corners start at the lower left, seen from outside.
    add(
      "front",
      [low.frontRight, low.frontLeft, high.frontLeft, high.frontRight],
      1
    );
    add(
      "back",
      [low.backLeft, low.backRight, high.backRight, high.backLeft],
      1
    );
    add(
      "left",
      [low.frontLeft, low.backLeft, high.backLeft, high.frontLeft],
      1
    );
    add(
      "right",
      [low.backRight, low.frontRight, high.frontRight, high.backRight],
      1
    );
    add(
      "top",
      [high.backLeft, high.backRight, high.frontRight, high.frontLeft],
      2
    );
    add(
      "bottom",
      [low.backRight, low.backLeft, low.frontLeft, low.frontRight],
      0
    );
  }

  /** The same block on both sides of the truck. Give the left one. */
  mirrored(block: Block): void {
    const flip = ([a, b]: readonly [number, number]) => [-b, -a] as const;
    this.block(block);
    this.block({
      ...block,
      x: flip(block.x),
      topX: block.topX && flip(block.topX),
    });
  }

  /** Turns a half profile around the X axis. Each point is [x, radius, color up to the next point]. */
  lathe(profile: readonly (readonly [number, number, string])[]): void {
    const rim = (i: number, x: number, radius: number): Point => {
      const angle = (i / TIRE_SIDES) * Math.PI * 2;
      return [x, Math.cos(angle) * radius, Math.sin(angle) * radius];
    };
    for (let p = 0; p < profile.length - 1; p++) {
      const [x0, r0, color] = profile[p];
      const [x1, r1] = profile[p + 1];
      for (let i = 0; i < TIRE_SIDES; i++) {
        const [a, b] = [rim(i, x0, r0), rim(i + 1, x0, r0)];
        const [c, d] = [rim(i + 1, x1, r1), rim(i, x1, r1)];
        if (r0 > 0) this.triangle([a, b, c], color);
        if (r1 > 0) this.triangle([a, c, d], color);
      }
    }
  }

  /** A straight bar between two points. */
  tube(from: Point, to: Point, radius: number, tones: Tones): void {
    const start = new Vector3(...from);
    const along = new Vector3(...to).sub(start);
    const length = along.length();
    const outer = this.transform.clone();
    this.transform
      .multiply(new Matrix4().makeTranslation(start))
      .multiply(
        new Matrix4().makeRotationFromQuaternion(
          new Quaternion().setFromUnitVectors(
            new Vector3(0, 0, 1),
            along.normalize()
          )
        )
      );
    this.block({
      x: [-radius, radius],
      y: [-radius, radius],
      z: [0, length],
      tones,
    });
    this.transform.copy(outer);
  }

  /** The same bar on both sides of the truck. */
  mirroredTube(from: Point, to: Point, radius: number, tones: Tones): void {
    this.tube(from, to, radius, tones);
    this.tube(
      [-from[0], from[1], from[2]],
      [-to[0], to[1], to[2]],
      radius,
      tones
    );
  }

  shell({ sections, strips, top }: Shell): void {
    for (let i = 0; i < sections.length - 1; i++) {
      const front = sections[i];
      const rear = sections[i + 1];
      const at = (section: Section, j: number, side: number): Point => {
        const [x, y] = section.outline[j];
        return [x * side, y, section.z];
      };
      strips.forEach((surface, j) => {
        this.surface(
          [
            at(front, j, 1),
            at(rear, j, 1),
            at(rear, j + 1, 1),
            at(front, j + 1, 1),
          ],
          surface,
          1
        );
        this.surface(
          [
            at(rear, j, -1),
            at(front, j, -1),
            at(front, j + 1, -1),
            at(rear, j + 1, -1),
          ],
          surface,
          1
        );
      });
      const last = strips.length;
      this.surface(
        [
          at(front, last, 1),
          at(rear, last, 1),
          at(rear, last, -1),
          at(front, last, -1),
        ],
        top,
        0
      );
    }
  }

  /** Closes the front or the rear end of a shell. */
  cap({ outline, z }: Section, color: string, facing: 1 | -1): void {
    const points: Point[] = [
      ...outline.map(([x, y]): Point => [x * facing, y, z]),
      ...outline.map(([x, y]): Point => [-x * facing, y, z]).reverse(),
    ];
    for (let i = 1; i < points.length - 1; i++) {
      this.triangle([points[0], points[i], points[i + 1]], color);
    }
  }

  /** A flat picture. The corners start at the lower left, seen from outside. */
  picture(corners: readonly Point[], map: string): void {
    this.paintedQuad(corners, map, false);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    const set = (name: string, values: number[], size: number) =>
      geometry.setAttribute(name, new Float32BufferAttribute(values, size));
    set("position", this.positions, 3);
    set("color", this.colors, 3);
    set("uv", this.uvs, 2);
    return toCreasedNormals(geometry, CREASE_ANGLE);
  }

  /** `axis` is the coordinate across the truck or up: 0 for x, 1 for y. */
  private surface(
    corners: readonly Point[],
    surface: string | Projection,
    axis: 0 | 1
  ): void {
    if (typeof surface === "string") {
      this.quad(corners, surface);
      return;
    }
    const { left, right, top, bottom } = this.area(surface.map);
    const share = (value: number, [from, to]: readonly [number, number]) =>
      MathUtils.clamp((value - from) / (to - from), 0.001, 0.999);
    const [a, b, c, d] = corners;
    for (const corner of [a, b, c, a, c, d]) {
      const along = share(corner[2], surface.z);
      const across = share(corner[axis], surface.across);
      // The rows of a side go down. The rows of a top go from the front to the rear.
      const [u, v] = axis === 1 ? [along, across] : [across, along];
      this.vertex(
        corner,
        WHITE,
        MathUtils.lerp(left, right, u),
        MathUtils.lerp(top, bottom, v)
      );
    }
  }

  private area(map: string): PaintArea {
    const area: PaintArea | undefined = this.atlas.areas[map];
    if (!area) throw new Error(`No paint map "${map}"`);
    return area;
  }

  private quad([a, b, c, d]: readonly Point[], color: string): void {
    this.triangle([a, b, c], color);
    this.triangle([a, c, d], color);
  }

  private triangle(corners: readonly Point[], color: string): void {
    const { left, top } = this.atlas.blank;
    for (const corner of corners) this.vertex(corner, color, left, top);
  }

  private paintedQuad(
    [a, b, c, d]: readonly Point[],
    map: string,
    mirror: boolean
  ): void {
    const area = this.area(map);
    const { top, bottom } = area;
    const left = mirror ? area.right : area.left;
    const right = mirror ? area.left : area.right;
    this.vertex(a, WHITE, left, bottom);
    this.vertex(b, WHITE, right, bottom);
    this.vertex(c, WHITE, right, top);
    this.vertex(a, WHITE, left, bottom);
    this.vertex(c, WHITE, right, top);
    this.vertex(d, WHITE, left, top);
  }

  private vertex(corner: Point, color: string, u: number, v: number): void {
    const { x, y, z } = this.point.set(...corner).applyMatrix4(this.transform);
    this.positions.push(x, y, z);
    this.color.set(color).toArray(this.colors, this.colors.length);
    this.uvs.push(u, v);
  }
}

/** The materials of the truck. The colors of the body are in the paint maps too. */
const createTones = (ramps: Ramps) => {
  const { violet, ink, navy, chrome, cyan, magenta, acid } = ramps;
  return {
    body: [violet[1], violet[2], violet[3]],
    frame: [ink[0], ink[0], navy[0]],
    chrome: [navy[2], chrome[0], chrome[1]],
    lamp: [cyan[1], cyan[2], cyan[2]],
    glow: [acid[0], acid[1], acid[1]],
    neon: [magenta[1], magenta[1], magenta[2]],
  } satisfies Record<string, Tones>;
};
type TruckTones = ReturnType<typeof createTones>;

const { z: HALF } = MODEL_HALF_SIZE;
const COWL_Z = 0.95;
const BED_Z = -0.75;
const BED_FLOOR = 0.4;
const ARCH_RADIUS = 0.92;
/** The end of the left exhaust pipe. */
const EXHAUST: Point = [0.5, -0.2, -2.6];
const ARCH_CENTER_Y = -0.55;

const SIDE: Projection = {
  map: "side",
  z: [HALF, -HALF],
  across: [0.75, -0.1],
};

const range = (from: number, to: number, steps: number): number[] =>
  Array.from({ length: steps + 1 }, (_, i) =>
    MathUtils.lerp(from, to, i / steps)
  );

/** The outline of the body at `z`: wheel arch, fender, shoulder and top edge. */
const bodySection = (z: number, wheelZ: number, topY: number): Section => {
  const toWheel = Math.abs(z) - wheelZ;
  const arch = ARCH_RADIUS ** 2 - toWheel ** 2;
  const lower = Math.max(
    -0.1,
    arch > 0 ? ARCH_CENTER_Y + Math.sqrt(arch) : -0.1
  );
  const fender = Math.max(0, 1 - (toWheel / 1.05) ** 2);
  // The corners are round, seen from above. The nose is narrower than the rear.
  const corner = MathUtils.clamp((Math.abs(z) - HALF + 0.5) / 0.5, 0, 1) ** 2;
  const width = 1 - corner * (z > 0 ? 0.2 : 0.08);
  return {
    z,
    outline: [
      [width + 0.26 * fender, lower],
      [width + 0.3 * fender, Math.max(lower + 0.07, 0.2)],
      [width + 0.22 * fender, Math.min(0.5 + 0.1 * fender, topY - 0.08)],
      [width - 0.02 + 0.06 * fender, topY - 0.03],
      [width - 0.14, topY],
    ],
  };
};

// AIDEV-NOTE: One function for each part, because Phase 3 detaches the hood, the doors and the bumpers.

const addFrame = (
  mesh: MeshBuilder,
  tones: TruckTones,
  wheelZ: number
): void => {
  // The dark inside of the body
  mesh.block({
    x: [-0.9, 0.9],
    y: [-0.04, 0.38],
    z: [-2.2, 2.2],
    tones: tones.frame,
  });
  mesh.block({
    x: [-0.4, 0.4],
    y: [-0.4, -0.04],
    z: [-1.2, 1.2],
    tones: tones.frame,
  });
  // Tubes to the axles
  mesh.mirroredTube(
    [0.62, -0.26, -0.8],
    [0.62, -0.26, 0.8],
    0.06,
    tones.chrome
  );
  for (const side of [-1, 1]) {
    mesh.mirroredTube(
      [0.62, -0.26, side * 0.8],
      [0.5, -0.52, side * (wheelZ - 0.1)],
      0.06,
      tones.chrome
    );
  }
};

const addFront = (
  mesh: MeshBuilder,
  tones: TruckTones,
  wheelZ: number
): void => {
  // The hood goes down in a curve and drops at the nose.
  const sections = [...range(HALF, 2.1, 2), ...range(1.95, COWL_Z, 7)].map(
    (z) => {
      const share = (z - COWL_Z) / (HALF - COWL_Z);
      return bodySection(z, wheelZ, 0.8 - 0.1 * share ** 2 - 0.12 * share ** 8);
    }
  );
  mesh.shell({
    sections,
    strips: [SIDE, SIDE, SIDE, tones.body[2]],
    top: { map: "hood", z: [HALF, COWL_Z], across: [0.9, -0.9] },
  });
  mesh.cap(sections[0], tones.body[0], 1);
  const z = HALF + 0.02;
  mesh.picture(
    [
      [-0.76, 0.1, z],
      [0.76, 0.1, z],
      [0.72, 0.5, z],
      [-0.72, 0.5, z],
    ],
    "front"
  );
  // Supercharger with an air intake
  mesh.block({
    x: [-0.26, 0.26],
    y: [0.7, 0.88],
    z: [1.25, 1.75],
    topX: [-0.22, 0.22],
    tones: tones.frame,
  });
  mesh.block({
    x: [-0.2, 0.2],
    y: [0.88, 1.06],
    z: [1.3, 1.7],
    topX: [-0.15, 0.15],
    topZ: [1.3, 1.58],
    tones: tones.chrome,
  });
};

const addDoors = (
  mesh: MeshBuilder,
  tones: TruckTones,
  wheelZ: number
): void => {
  mesh.shell({
    sections: range(COWL_Z, BED_Z, 8).map((z) => bodySection(z, wheelZ, 0.8)),
    strips: [SIDE, SIDE, SIDE, tones.body[2]],
    top: tones.body[1],
  });
  // Mirrors
  mesh.mirrored({
    x: [0.95, 1.2],
    y: [0.86, 1],
    z: [0.72, 0.86],
    topX: [0.98, 1.2],
    tones: tones.chrome,
  });
  // Side skirts with a neon line
  mesh.mirrored({
    x: [0.8, 1.14],
    y: [-0.36, -0.08],
    z: [-0.68, 0.68],
    topX: [0.8, 1.04],
    topZ: [-0.78, 0.78],
    tones: tones.body,
  });
  mesh.mirrored({
    x: [1.04, 1.17],
    y: [-0.4, -0.3],
    z: [-0.68, 0.68],
    tones: tones.neon,
  });
};

const addCabin = (mesh: MeshBuilder, tones: TruckTones): void => {
  // The side view of the cabin, from the windshield to the rear window
  const profile = [
    [1.15, 0.79],
    [0.45, 1.36],
    [0.2, 1.46],
    [-0.15, 1.48],
    [-0.45, 1.42],
    [-0.75, 0.79],
  ] as const;
  const sections = profile.map(([z, y]): Section => {
    const width = 0.94 - (y - 0.79) * 0.26;
    const edge = y > 0.8 ? 0.07 : 0.01;
    return {
      z,
      outline: [
        [0.95, 0.76],
        [width, y - edge],
        [width - 0.12, y],
      ],
    };
  });
  const side: Projection = {
    map: "cabinSide",
    z: [1.15, BED_Z],
    across: [1.48, 0.74],
  };
  mesh.shell({
    sections: sections.slice(1, 5),
    strips: [side, tones.body[2]],
    top: { map: "roof", z: [0.45, -0.45], across: [0.7, -0.7] },
  });
  for (const i of [0, 4]) {
    mesh.shell({
      sections: sections.slice(i, i + 2),
      strips: [side, tones.body[2]],
      top: {
        map: i === 0 ? "windshield" : "rearWindow",
        z: i === 0 ? [0.45, 1.15] : [-0.45, BED_Z],
        across: i === 0 ? [0.82, -0.82] : [-0.82, 0.82],
      },
    });
  }
  // AIDEV-NOTE: The light bar is not higher than the roof, because `shell` in the truck data does not include it.
  mesh.block({
    x: [-0.62, 0.62],
    y: [1.3, 1.48],
    z: [0.36, 0.56],
    tones: tones.frame,
  });
  for (const x of [0.06, 0.36]) {
    mesh.mirrored({
      x: [x, x + 0.22],
      y: [1.33, 1.47],
      z: [0.56, 0.62],
      tones: tones.lamp,
    });
  }
};

const addBed = (mesh: MeshBuilder, tones: TruckTones, wheelZ: number): void => {
  const sections = range(BED_Z, -HALF, 11).map((z) => {
    const { outline } = bodySection(z, wheelZ, 0.8);
    const [x] = outline[4];
    return { z, outline: [...outline, [x - 0.02, BED_FLOOR] as const] };
  });
  mesh.shell({
    sections,
    strips: [SIDE, SIDE, SIDE, tones.body[2], tones.body[0]],
    top: tones.frame[0],
  });
  // Tailgate
  const rear = bodySection(-HALF, wheelZ, 0.8);
  mesh.cap(rear, tones.body[1], -1);
  mesh.block({
    x: [-0.8, 0.8],
    y: [BED_FLOOR, 0.8],
    z: [-HALF, -HALF + 0.1],
    tones: tones.body,
  });
  const z = -HALF - 0.02;
  mesh.picture(
    [
      [0.88, 0.16, z],
      [-0.88, 0.16, z],
      [-0.82, 0.74, z],
      [0.82, 0.74, z],
    ],
    "rear"
  );
  // Roll cage
  mesh.mirroredTube([0.62, 1.4, -0.5], [0.7, 0.72, -2], 0.06, tones.chrome);
  mesh.mirroredTube([0.66, 1.08, -1.2], [0.7, 0.5, -0.85], 0.05, tones.chrome);
  mesh.tube([-0.66, 1.08, -1.2], [0.66, 1.08, -1.2], 0.06, tones.chrome);
  // Spoiler
  mesh.mirrored({
    x: [0.6, 0.72],
    y: [0.78, 0.92],
    z: [-2.3, -2.1],
    tones: tones.frame,
  });
  mesh.block({
    x: [-1, 1],
    y: [0.9, 0.99],
    z: [-2.46, -2.06],
    topZ: [-2.46, -2.12],
    tones: tones.body,
  });
  // Antenna
  mesh.tube([-0.8, 0.78, -0.85], [-0.8, 1.7, -1.2], 0.035, tones.chrome);
  mesh.block({
    x: [-0.86, -0.74],
    y: [1.66, 1.8],
    z: [-1.28, -1.14],
    tones: tones.neon,
  });
  // Glowing tank
  const outer = mesh.transform.clone();
  mesh.transform.multiply(new Matrix4().makeTranslation(0, 0.56, -1.55));
  mesh.lathe([
    [-0.5, 0, tones.chrome[1]],
    [-0.5, 0.2, tones.chrome[1]],
    [-0.36, 0.22, tones.glow[1]],
    [0.36, 0.22, tones.chrome[1]],
    [0.5, 0.2, tones.chrome[1]],
    [0.5, 0, tones.chrome[1]],
  ]);
  mesh.transform.copy(outer);
};

const addBumpers = (mesh: MeshBuilder, tones: TruckTones): void => {
  for (const [z, y, side] of [
    [2.48, 0, 1],
    [-2.44, 0.04, -1],
  ]) {
    mesh.tube([-0.7, y, z], [0.7, y, z], 0.1, tones.chrome);
    mesh.mirroredTube(
      [0.66, y, z],
      [1.02, y, z - side * 0.28],
      0.1,
      tones.chrome
    );
  }
};

/** Everything that does not move against the chassis. */
const addExhausts = (mesh: MeshBuilder, tones: TruckTones): void => {
  mesh.mirroredTube([EXHAUST[0], -0.1, -2], EXHAUST, 0.1, tones.chrome);
};

export const createBodyGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const mesh = new MeshBuilder(atlas);
  const tones = createTones(ramps);
  const scaleZ = size.halfLength / MODEL_HALF_SIZE.z;
  const wheelZ = size.wheelZ / scaleZ;
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    scaleZ
  );
  addFrame(mesh, tones, wheelZ);
  addFront(mesh, tones, wheelZ);
  addDoors(mesh, tones, wheelZ);
  addCabin(mesh, tones);
  addBed(mesh, tones, wheelZ);
  addBumpers(mesh, tones);
  addExhausts(mesh, tones);
  return mesh.build();
};

/** A wheel with its axle along X. Both sides look the same. */
export const createWheelGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { wheelRadius: radius } = size;
  const halfWidth = size.wheelWidth / 2;
  const { ink, navy, chrome, cyan, magenta } = ramps;
  const mesh = new MeshBuilder(atlas);

  // From the hub to the tread: hub, deep rim, bright ring, then the side of the tire, which bulges out over the rim
  const rimX = halfWidth * 0.72;
  const half = [
    [rimX, 0, magenta[1]],
    [rimX, radius * 0.1, ink[0]],
    [rimX - 0.08, radius * 0.34, cyan[1]],
    [rimX + 0.04, radius * 0.46, ink[0]],
    [halfWidth, radius * 0.62, ink[0]],
    [halfWidth, radius * 0.82, navy[2]],
    [halfWidth * 0.86, radius * 0.92, ink[0]],
  ] as const;
  // A profile goes from -X to +X. The color of a point belongs to the surface after it.
  mesh.lathe([
    ...half.map(([x, r], i) => [-x, r, half[i][2]] as const),
    ...half
      .map(([x, r], i) => [x, r, half[Math.max(0, i - 1)][2]] as const)
      .reverse(),
  ]);

  // Large tread blocks. The gaps between them are the notches.
  for (let i = 0; i < TREAD_BLOCKS; i++) {
    mesh.transform.makeRotationX((i / TREAD_BLOCKS) * Math.PI * 2);
    mesh.block({
      x: [-halfWidth * 0.88, halfWidth * 0.88],
      y: [radius * 0.84, radius * 0.97],
      z: [-radius * 0.34, radius * 0.34],
      topX: [-halfWidth * 0.76, halfWidth * 0.76],
      topZ: [-radius * 0.3, radius * 0.3],
      tones: [ink[0], navy[0], navy[0]],
    });
  }
  for (let i = 0; i < SPOKES; i++) {
    mesh.transform.makeRotationX((i / SPOKES) * Math.PI * 2);
    mesh.block({
      x: [-rimX + 0.01, rimX - 0.01],
      y: [radius * 0.08, radius * 0.37],
      z: [-radius * 0.07, radius * 0.07],
      topZ: [-radius * 0.11, radius * 0.11],
      tones: [navy[2], chrome[0], navy[2]],
    });
  }
  mesh.transform.identity();
  return mesh.build();
};

export const exhaustX = (size: BodySize): number =>
  (EXHAUST[0] * size.halfWidth) / MODEL_HALF_SIZE.x;
export const exhaustY = (size: BodySize): number =>
  (EXHAUST[1] * size.halfHeight) / MODEL_HALF_SIZE.y;
export const exhaustZ = (size: BodySize): number =>
  (EXHAUST[2] * size.halfLength) / MODEL_HALF_SIZE.z;

/** Two flames of 1 m, from z = 0 to the rear. The view moves them to `exhaustZ` and changes their length. */
export const createFlameGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { cyan, magenta } = ramps;
  const mesh = new MeshBuilder(atlas);
  const x = exhaustX(size);
  const y = exhaustY(size);
  // Blocks with clear steps look like pixel art. The last one is a separate spark.
  const steps = [
    { from: 0, to: 0.22, half: 0.16, color: cyan[2] },
    { from: 0.22, to: 0.48, half: 0.24, color: magenta[2] },
    { from: 0.48, to: 0.72, half: 0.15, color: magenta[1] },
    { from: 0.86, to: 1, half: 0.08, color: magenta[1] },
  ];
  for (const { from, to, half, color } of steps) {
    mesh.mirrored({
      x: [x - half, x + half],
      y: [y - half, y + half],
      z: [-to, -from],
      tones: [color, color, color],
    });
  }
  return mesh.build();
};

/** The bright rear strips. They cover the strips in the `rear` paint map. */
export const createBrakeLampGeometry = (
  size: BodySize,
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { magenta } = ramps;
  const mesh = new MeshBuilder(atlas);
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    size.halfLength / MODEL_HALF_SIZE.z
  );
  const core: Tones = [magenta[2], magenta[2], magenta[2]];
  const z = [-2.42, -2.36] as const;
  mesh.block({ x: [-0.86, 0.86], y: [0.49, 0.58], z, tones: core });
  mesh.mirrored({ x: [0.4, 0.87], y: [0.32, 0.41], z, tones: core });
  return mesh.build();
};

/** A bar from y = 0 to y = 1. The view stretches it between two points. */
export const createStrutGeometry = (
  ramps: Ramps,
  atlas: PaintAtlas
): BufferGeometry => {
  const { chrome, navy } = ramps;
  const mesh = new MeshBuilder(atlas);
  mesh.block({
    x: [-0.5, 0.5],
    y: [0, 1],
    z: [-0.5, 0.5],
    tones: [navy[2], chrome[0], chrome[0]],
  });
  return mesh.build();
};
