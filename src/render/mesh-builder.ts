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

import { type PaintArea, type PaintAtlas } from "./paint-map";

export type BodySize = TruckTuning["body"];
type Face = "front" | "back" | "left" | "right" | "top" | "bottom";
export type Point = readonly [number, number, number];

/** Dark, middle and light color of one material. */
export type Tones = readonly [string, string, string];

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
export interface Section {
  z: number;
  outline: readonly (readonly [number, number])[];
}

/** Projects a paint map on a surface. `u` goes from the first to the second z, `v` from the top. */
export interface Projection {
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

/** The chassis that the parts of the truck are made for. Other sizes scale them. */
export const MODEL_HALF_SIZE = { x: 1.1, y: 0.45, z: 2.35 };
const WHITE = "#ffffff";
const TIRE_SIDES = 14;
/** Faces that meet at a smaller angle look like one curved surface. */
const CREASE_ANGLE = 0.45;

/** Collects flat faces with a color and a paint area. */
export class MeshBuilder {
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

/** A builder that scales the model chassis to the size of the truck. */
export const createScaledBuilder = (
  atlas: PaintAtlas,
  size: BodySize
): MeshBuilder => {
  const mesh = new MeshBuilder(atlas);
  mesh.transform.makeScale(
    size.halfWidth / MODEL_HALF_SIZE.x,
    size.halfHeight / MODEL_HALF_SIZE.y,
    size.halfLength / MODEL_HALF_SIZE.z
  );
  return mesh;
};

export const range = (from: number, to: number, steps: number): number[] =>
  Array.from({ length: steps + 1 }, (_, i) =>
    MathUtils.lerp(from, to, i / steps)
  );
