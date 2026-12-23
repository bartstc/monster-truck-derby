import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Shape,
  SphereGeometry,
} from "three";

import { halfPipeStrips, pipeBanks } from "@/lib/half-pipe";
import {
  type BlockData,
  type CrusherData,
  type PitData,
  type PipeData,
  type RampData,
  type SpikesData,
} from "@/sim/arena";

import { type Ramps } from "./paint-map";
import { box, drum, merge, paint, pick } from "./prop-geometry";

type Point = readonly [number, number, number];

// AIDEV-NOTE: The colliders are simple wedges and boxes. A detail can stand out of its collider by some centimeters only.

/** A shape in the X-Y plane that goes from z0 to z1. */
const extrude = (
  hex: string,
  points: readonly (readonly [number, number])[],
  z0: number,
  z1: number
): BufferGeometry => {
  const shape = new Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  return paint(
    new ExtrudeGeometry(shape, {
      depth: z1 - z0,
      bevelEnabled: false,
    }).translate(0, 0, z0),
    hex
  );
};

/** The solid wedge of a ramp. It goes up toward +Z. */
const wedge = (hex: string, { width, height, length }: RampData) => {
  const geometry = new BoxGeometry(width, height, length);
  geometry.translate(0, height / 2, 0);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    if (position.getZ(i) < 0) position.setY(i, 0);
  }
  return paint(geometry, hex);
};

/**
 * Puts flat boxes on the slope of a ramp. `from` and `to` are shares of the length, and `x` is in meters. A small `lift`
 * puts a box on top of another one.
 */
const slope = ({ height, length }: RampData) => {
  const angle = Math.atan2(height, length);
  const surface = Math.hypot(height, length);
  return (
    hex: string,
    x: number,
    width: number,
    from: number,
    to: number,
    lift = 0,
    thickness = 0.05
  ): BufferGeometry => {
    const middle = (from + to) / 2;
    return paint(
      new BoxGeometry(width, thickness, (to - from) * surface)
        .translate(0, thickness / 2 + lift, 0)
        .rotateX(-angle)
        .translate(x, middle * height, (middle - 0.5) * length),
      hex
    );
  };
};

/** Diagonal warning stripes would be too fine for the art pixels, so the stripes are blocks. */
const stripes = (
  colors: readonly [string, string],
  width: number,
  place: (hex: string, x: number, size: number) => BufferGeometry
): BufferGeometry[] => {
  const count = Math.max(2, Math.round(width / 0.9));
  const size = width / count;
  return Array.from({ length: count }, (_, i) =>
    place(colors[i % 2], (i + 0.5) * size - width / 2, size)
  );
};

/** Rusty plates with welds on a frame of scrap, tire marks and a warning edge. */
const createPlateRamp = (
  ramp: RampData,
  { rust, ground, scrap, ink, hazard, navy }: Ramps
): BufferGeometry => {
  const { width, height, length } = ramp;
  const on = slope(ramp);
  const columns = Math.round(width / 2.6);
  const rows = Math.round(length / 2.4);
  const plate = width / columns;
  const colors = [rust[2], rust[3], ground[3], rust[2], ground[4], rust[1]];
  const posts = Math.round(length / 1.8);
  return merge([
    wedge(ink[0], ramp),
    ...Array.from({ length: columns * rows }, (_, i) => {
      const column = i % columns;
      const row = Math.floor(i / columns);
      const x = (column + 0.5) * plate - width / 2;
      const end = (row + 1) / rows - (row === rows - 1 ? 0.06 : 0.012);
      const lift = ((i * 5) % 3) * 0.02;
      return [
        on(pick(colors, i + 2, row), x, plate - 0.1, row / rows, end, lift),
        // A patch on some plates, and a bright weld on the others.
        i % 3 === 1
          ? on(
              pick(colors, i, row + 3),
              x + 0.3,
              plate * 0.4,
              (row + 0.25) / rows,
              (row + 0.7) / rows,
              0.09
            )
          : on(
              scrap[1],
              x - plate * 0.3,
              0.12,
              (row + 0.1) / rows,
              (row + 0.45) / rows,
              0.09
            ),
      ];
    }).flat(),
    ...[-1.4, 1.4].map((x) => on(ink[0], x, 0.5, 0.12, 0.9, 0.11, 0.02)),
    ...[-1.1, 1.7].map((x) => on(ground[1], x, 0.25, 0.3, 0.8, 0.12, 0.02)),
    ...stripes([hazard[0], ink[0]], width, (hex, x, size) =>
      on(hex, x, size, 0.94, 1, 0.04, 0.1)
    ),
    // The frame on both sides, and the props behind the high edge.
    ...[-1, 1].flatMap((side) => [
      ...Array.from({ length: posts }, (_, i) => {
        const share = (i + 1) / posts;
        return box(
          i % 2 ? navy[1] : rust[2],
          [0.16, height * share, 0.22],
          [side * (width / 2 + 0.06), 0, (share - 0.5) * length - 0.1]
        );
      }),
      on(rust[3], side * (width / 2 + 0.05), 0.2, 0, 1, -0.12, 0.22),
      box(
        rust[1],
        [0.12, 0.2, length * 0.6],
        [side * (width / 2 + 0.04), 0.3, length * 0.2]
      ),
      box(
        hazard[1],
        [0.3, 0.3, 0.3],
        [side * (width / 2), height, length / 2 - 0.1]
      ),
    ]),
    ...Array.from({ length: columns + 1 }, (_, i) =>
      box(
        rust[2],
        [0.25, height, 0.14],
        [i * plate - width / 2, 0, length / 2 + 0.04]
      )
    ),
    box(navy[1], [width, 0.25, 0.12], [0, height * 0.45, length / 2 + 0.05]),
  ]);
};

/** The lowered deck of a car transporter: two tracks of steel grid, side rails, wheels and rear lights. */
const createTransporterRamp = (
  ramp: RampData,
  { ground, metal, curb, ink, blood, paint: light, brown }: Ramps
): BufferGeometry => {
  const { width, height, length } = ramp;
  const on = slope(ramp);
  const slats = Math.round(length / 0.75);
  const track = width * 0.3;
  const wheel = 0.55;
  return merge([
    wedge(ground[1], ramp),
    ...[-1, 1].flatMap((side) => [
      on(metal[0], side * width * 0.25, track, 0, 0.97),
      ...Array.from({ length: slats }, (_, i) =>
        on(
          i % 4 === 3 ? metal[1] : metal[2],
          side * width * 0.25,
          track - 0.2,
          (i + 0.2) / slats,
          (i + 0.65) / slats,
          0.04
        )
      ),
      // The rail, with reflectors.
      on(curb[1], side * (width / 2 - 0.14), 0.28, 0, 1, 0, 0.22),
      ...[0.2, 0.45, 0.7].map((at) =>
        on(brown[1], side * (width / 2 - 0.14), 0.3, at, at + 0.05, 0.02, 0.22)
      ),
      on(ink[0], side * width * 0.25 - 0.4, 0.4, 0.1, 0.75, 0.09, 0.02),
      // The wheels below the high end.
      ...[0.18, 0.32].map((at) =>
        paint(
          new CylinderGeometry(wheel, wheel, 0.3, 10)
            .rotateZ(Math.PI / 2)
            .translate(side * (width / 2 + 0.02), wheel, at * length),
          ink[0]
        )
      ),
      ...[0.18, 0.32].map((at) =>
        box(
          metal[1],
          [0.36, 0.35, 0.35],
          [side * (width / 2 + 0.02), wheel - 0.17, at * length]
        )
      ),
      box(
        blood[1],
        [0.7, 0.22, 0.1],
        [side * (width / 2 - 0.7), height * 0.55, length / 2 + 0.05]
      ),
    ]),
    // The middle beam, the winch and the rear board.
    on(ground[3], 0, width * 0.12, 0, 0.98),
    on(curb[2], 0, 0.8, 0.86, 0.95, 0.05, 0.12),
    ...stripes([curb[2], ground[0]], width, (hex, x, size) =>
      box(hex, [size, 0.35, 0.08], [x, height - 0.4, length / 2 + 0.03])
    ),
    box(light[1], [1.6, 0.4, 0.1], [0, height * 0.3, length / 2 + 0.04]),
  ]);
};

/** Concrete with joints, a yellow edge and a painted arrow. */
const createConcreteRamp = (
  ramp: RampData,
  { ground, curb, paint: light }: Ramps
): BufferGeometry => {
  const { width, height, length } = ramp;
  const on = slope(ramp);
  return merge([
    wedge(ground[4], ramp),
    ...Array.from({ length: 6 }, (_, i) =>
      on(ground[3], 0, width, i / 6, i / 6 + 0.02, -0.03)
    ),
    ...[-1, 1].flatMap((side) => [
      on(curb[1], side * (width / 2 - 0.12), 0.24, 0, 1, 0, 0.2),
      on(ground[2], side * 1.4, 0.45, 0.05, 0.95, 0.01, 0.02),
      box(
        ground[2],
        [0.06, height * 0.5, length * 0.3],
        [side * (width / 2), 0, length * 0.3]
      ),
    ]),
    // The arrow up the ramp.
    on(light[1], 0, 0.4, 0.3, 0.6, 0.02, 0.03),
    on(light[1], 0, 1.4, 0.6, 0.65, 0.02, 0.03),
    on(light[1], 0, 0.9, 0.65, 0.7, 0.02, 0.03),
    on(light[1], 0, 0.4, 0.7, 0.75, 0.02, 0.03),
  ]);
};

/** The dirt stands out of the collider by this length, so that the sides are not vertical. In meters. */
const SKIRT = 0.9;

/** The size of one lump of dirt, in meters. */
const LUMP = 0.4;

/** Packed dirt with two ruts and loose sides. It has the colors of the floor. */
const createDirtRamp = (
  { width, height, length }: RampData,
  { ground, brown }: Ramps
): BufferGeometry => {
  const half = width / 2;
  const line = (from: number, to: number) => {
    const count = Math.round((to - from) / LUMP);
    return Array.from(
      { length: count + 1 },
      (_, i) => from + ((to - from) * i) / count
    );
  };
  const xs = [-half - SKIRT, -half - SKIRT / 2, ...line(-half, half)];
  xs.push(half + SKIRT / 2, half + SKIRT);
  const zs = [...line(-length / 2, length / 2)];
  zs.push(length / 2 + SKIRT / 2, length / 2 + SKIRT);
  // AIDEV-NOTE: A hash and not a generator, so that all jumps have the same mesh and no visible row pattern.
  const hash = (a: number, b: number) => {
    const n = Math.imul(a * 73 + b * 151 + 7, 0x45d9f3b);
    return ((n ^ (n >>> 13)) >>> 0) % 97;
  };
  const at = (column: number, row: number): Point => {
    const x = xs[column];
    const z = zs[row];
    const out = Math.max(Math.abs(x) - half, z - length / 2, 0) / SKIRT;
    const top = (Math.min(z, length / 2) / length + 0.5) * height;
    const rough = out > 0 ? ((hash(column, row) % 5) - 2) * 0.07 : 0;
    return [x + rough, top * Math.max(0, 1 - out) + 0.02, z + rough];
  };
  const parts: BufferGeometry[] = [];
  for (let row = 0; row + 1 < zs.length; row++) {
    for (let column = 0; column + 1 < xs.length; column++) {
      const [a, b, c, d] = [
        at(column, row),
        at(column + 1, row),
        at(column, row + 1),
        at(column + 1, row + 1),
      ];
      const geometry = new BufferGeometry();
      geometry.setAttribute(
        "position",
        new Float32BufferAttribute([...a, ...c, ...b, ...b, ...c, ...d], 3)
      );
      const middle = Math.abs((xs[column] + xs[column + 1]) / 2);
      const rut = Math.abs(middle - 1.5) < LUMP * 0.7;
      const side = middle > half || zs[row] >= length / 2;
      const tones = rut
        ? [ground[1], ground[1], ground[0]]
        : side
          ? [ground[2], ground[1], ground[2], brown[0]]
          : [ground[3], ground[3], ground[2], ground[3], ground[4]];
      parts.push(paint(geometry, tones[hash(row, column) % tones.length]));
    }
  }
  return merge(parts);
};

const sizes = ({ halfWidth, halfHeight, halfLength }: BlockData) => ({
  w: halfWidth * 2,
  h: halfHeight * 2,
  l: halfLength * 2,
});

/** Pressed cars in two layers. */
const createCubes = (
  block: BlockData,
  { rust, navy, scrap, ink, violet, teal, blood }: Ramps
): BufferGeometry => {
  const { w, h, l } = sizes(block);
  const columns = Math.max(1, Math.round(w / 1.6));
  const rows = Math.max(1, Math.round(l / 1.6));
  const colors = [blood[0], teal[1], rust[3], navy[2], violet[0], rust[2]];
  const cube = (layer: number, column: number, row: number) => {
    const cw = w / columns;
    const cl = l / rows;
    const x = (column + 0.5) * cw - w / 2;
    const z = (row + 0.5) * cl - l / 2;
    const y = (layer * h) / 2;
    const i = layer * 5 + column * 3 + row;
    // Each cube has thin layers: the roof, the glass and the body of the pressed car.
    return [0, 1, 2, 3].map((k) =>
      box(
        k === 1
          ? ink[0]
          : k === 2 && i % 3 === 0
            ? scrap[1]
            : colors[i % colors.length],
        [
          cw - 0.08 - ((i + k * 3) % 3) * 0.07,
          h / 8 - (k === 1 ? 0.02 : 0),
          cl - 0.08 - ((i * 2 + k) % 3) * 0.07,
        ],
        [x, y + (k * h) / 8, z]
      )
    );
  };
  return merge(
    [0, 1].flatMap((layer) =>
      Array.from({ length: columns }, (_, column) =>
        Array.from({ length: rows }, (_, row) => cube(layer, column, row))
      ).flat(2)
    )
  );
};

/** A shipping container along the longer side, with ribs, a door and rust. */
const createContainer = (
  block: BlockData,
  { rust, navy, ink, scrap, hazard, ground }: Ramps
): BufferGeometry => {
  const { w, h, l } = sizes(block);
  const along = w > l;
  const long = along ? w : l;
  const wide = along ? l : w;
  const ribs = Math.round(long / 0.6);
  const part = (hex: string, size: Point, place: Point) =>
    box(hex, size, place);
  const geometry = merge([
    part(rust[2], [wide - 0.1, h - 0.04, long - 0.1], [0, 0, 0]),
    ...[-1, 1].flatMap((side) => [
      ...Array.from({ length: ribs }, (_, i) =>
        part(
          (i * i + 3) % 7 === 2 ? rust[1] : rust[3],
          [0.1, h - 0.5, 0.3],
          [(side * wide) / 2, 0.25, ((i + 0.5) / ribs - 0.5) * (long - 0.4)]
        )
      ),
      part(rust[1], [0.2, 0.25, long], [side * (wide / 2 - 0.05), 0, 0]),
      part(rust[1], [0.2, 0.25, long], [side * (wide / 2 - 0.05), h - 0.25, 0]),
      // The faded name of the owner.
      ...[-1.4, -0.7, 0.1, 0.8].map((z, i) =>
        part(
          scrap[1],
          [0.16, i % 2 ? 0.5 : 0.7, 0.4],
          [(side * wide) / 2, h * 0.45, z]
        )
      ),
    ]),
    // The plates on the roof, and dents.
    ...Array.from({ length: Math.round(long / 1.2) }, (_, i) =>
      part(
        pick([rust[2], rust[3], ground[3], rust[2]], i + 1, 3),
        [wide - 0.5, 0.04, 1],
        [0, h - 0.04, (i + 0.5) * 1.2 - long / 2]
      )
    ),
    ...stripes([hazard[0], ink[0]], wide, (hex, x, size) =>
      part(hex, [size, 0.05, 0.4], [x, h - 0.03, long / 2 - 0.2])
    ),
    // The doors with their bars.
    ...[-1, 1].flatMap((side) => [
      part(
        navy[1],
        [wide / 2 - 0.2, h - 0.5, 0.1],
        [(side * wide) / 4, 0.25, long / 2]
      ),
      part(
        scrap[1],
        [0.1, h - 0.4, 0.12],
        [(side * wide) / 5, 0.2, long / 2 + 0.03]
      ),
      part(ink[0], [wide - 0.6, h - 0.6, 0.06], [0, 0.3, -long / 2 - 0.01]),
    ]),
  ]);
  return along ? geometry.rotateY(Math.PI / 2) : geometry;
};

/** The concrete base of a parking lamp: yellow paint, chipped edges and scratches from cars. */
const createLampBase = (
  block: BlockData,
  { ground, curb, metal }: Ramps
): BufferGeometry => {
  const { w, h, l } = sizes(block);
  const chip = 0.22;
  return merge([
    box(ground[4], [w, h * 0.35, l], [0, 0, 0]),
    box(curb[2], [w - 0.05, h * 0.4, l - 0.05], [0, h * 0.35, 0]),
    // The top has no corners, because the cars broke them.
    box(ground[5], [w - chip * 2, h * 0.25, l], [0, h * 0.75, 0]),
    box(ground[5], [w, h * 0.25, l - chip * 2], [0, h * 0.75, 0]),
    box(ground[2], [0.5, h * 0.12, l + 0.03], [0.3, h * 0.5, 0]),
    box(ground[3], [w + 0.03, h * 0.12, 0.7], [0, h * 0.42, -0.2]),
    box(ground[1], [w + 0.04, h * 0.08, 0.3], [0, h * 0.6, 0.4]),
    box(metal[0], [0.7, 0.1, 0.7], [0, h, 0]),
  ]);
};

/** A low parking deck: concrete with dark openings, columns, a yellow edge and painted bays. */
const createDeck = (
  block: BlockData,
  { ground, curb, paint: light }: Ramps
): BufferGeometry => {
  const { w, h, l } = sizes(block);
  const bays = Math.round(w / 2.7);
  const slab = 0.45;
  return merge([
    box(ground[0], [w - 0.5, h - slab, l - 0.5], [0, 0, 0]),
    box(ground[4], [w, slab, l], [0, h - slab, 0]),
    box(curb[1], [w + 0.04, 0.16, l + 0.04], [0, h - slab, 0]),
    ...Array.from({ length: bays + 1 }, (_, i) => {
      const x = (i / bays - 0.5) * (w - 0.5);
      return [-1, 1].map((side) =>
        box(ground[3], [0.45, h - slab, 0.45], [x, 0, side * (l / 2 - 0.23)])
      );
    }).flat(),
    // The bays on top, and some repairs in the concrete.
    ...Array.from({ length: bays + 1 }, (_, i) =>
      box(
        light[1],
        [0.14, 0.03, l * 0.36],
        [(i / bays - 0.5) * (w - 0.6), h, -l * 0.28]
      )
    ),
    box(light[1], [w - 0.6, 0.03, 0.14], [0, h, -l * 0.1]),
    box(ground[3], [1.8, 0.02, 1.2], [w * 0.2, h, l * 0.25]),
    box(ground[2], [1, 0.03, 0.6], [w * 0.22, h, l * 0.27]),
    box(ground[5], [2.2, 0.02, 0.8], [-w * 0.25, h, l * 0.1]),
  ]);
};

/** A low curb with grass. A truck drives over it. */
const createIsland = (
  block: BlockData,
  { ground, curb, grass, brown }: Ramps
): BufferGeometry => {
  const { w, h, l } = sizes(block);
  return merge([
    box(ground[5], [w, h, l], [0, 0, 0]),
    ...[-1, 1].map((side) =>
      box(curb[1], [w + 0.02, h * 0.8, 0.5], [0, 0.02, side * (l / 2 - 0.25)])
    ),
    box(grass[1], [w - 0.6, 0.06, l - 0.6], [0, h, 0]),
    ...Array.from({ length: 14 }, (_, i) =>
      box(
        pick([grass[0], grass[2], brown[1], grass[0]], i, 2),
        [0.4 + (i % 3) * 0.2, 0.06 + (i % 2) * 0.08, 0.4 + (i % 4) * 0.15],
        [
          (((i * 37) % 10) / 10 - 0.45) * (w - 1.4),
          h + 0.04,
          ((i + 0.5) / 14 - 0.5) * (l - 1.4),
        ]
      )
    ),
  ]);
};

/** A side of the crusher frame: a steel column with a hydraulic cylinder and warning paint. */
const createPress = (
  block: BlockData,
  { navy, scrap, hazard, ink, rust }: Ramps
): BufferGeometry => {
  const { w, h, l } = sizes(block);
  return merge([
    box(ink[0], [w, 0.6, l], [0, 0, 0]),
    ...[-1, 1].map((side) =>
      box(navy[1], [w, h, 0.8], [0, 0, side * (l / 2 - 0.4)])
    ),
    box(navy[0], [w * 0.6, h, l - 1], [0, 0, 0]),
    box(scrap[1], [w * 0.5, h - 1, 0.4], [0, 0.6, l * 0.12]),
    box(rust[2], [w + 0.04, 0.4, l * 0.7], [0, h * 0.5, 0]),
    ...[0, 1, 2, 3].map((i) =>
      box(
        i % 2 ? ink[0] : hazard[0],
        [w + 0.06, 0.4, 0.86],
        [0, 0.6 + i * 0.4, l / 2 - 0.4]
      )
    ),
    box(hazard[1], [0.35, 0.35, 0.35], [0, h, l / 2 - 0.4]),
  ]);
};

/** Half of a cut tank: curved steel with rings, rust and a warning edge. */
export const createPipeGeometry = (
  { width, height, length }: PipeData,
  { rust, ground, ink, hazard }: Ramps
): BufferGeometry => {
  const strips = halfPipeStrips(width, height);
  const rings = Math.round(length / 2.4);
  const colors = [rust[2], rust[3], rust[2], ground[3], rust[1], rust[3]];
  const lift = 0.03;
  const lumps = Math.round(length / 0.7);
  const earth = [ground[2], ground[3], ground[2], ground[1], ground[3]];
  return merge([
    // The earth banks. Each slice has three steps of color from the edge to the floor.
    ...pipeBanks(width, height).flatMap(({ x0, y0, x1, y1 }, side) =>
      Array.from({ length: lumps * 3 }, (_, i) => {
        const step = i % 3;
        const slice = Math.floor(i / 3);
        const at = (share: number): [number, number] => [
          x0 + (x1 - x0) * share,
          y0 + (y1 - y0) * share,
        ];
        const [a, b] = [at(step / 3), at((step + 1) / 3)];
        return extrude(
          pick(earth, slice + side * 3, step + 1),
          [[a[0], -0.01], [b[0], -0.01], b, a],
          (slice / lumps - 0.5) * length,
          ((slice + 1) / lumps - 0.5) * length
        );
      })
    ),
    ...strips.flatMap(({ x0, y0, x1, y1 }, i) => [
      extrude(
        ink[0],
        [
          [x0, 0],
          [x1, 0],
          [x1, y1 + 0.001],
          [x0, y0 + 0.001],
        ],
        -length / 2,
        length / 2
      ),
      ...Array.from({ length: rings }, (_, ring) => {
        const start = (ring / rings - 0.5) * length;
        return extrude(
          pick(colors, i + 1, ring + 1),
          [
            [x0, y0],
            [x1, y1],
            [x1, y1 + lift],
            [x0, y0 + lift],
          ],
          start + 0.08,
          start + length / rings - 0.08
        );
      }),
    ]),
    ...[-1, 1].flatMap((side) => [
      ...Array.from({ length: rings + 1 }, (_, i) =>
        box(
          rust[1],
          [0.16, height, 0.3],
          [side * (width / 2), 0, (i / rings - 0.5) * (length - 0.3)]
        )
      ),
      box(rust[3], [0.24, 0.2, length], [side * (width / 2), height - 0.1, 0]),
      ...Array.from({ length: 8 }, (_, i) =>
        box(
          i % 2 ? ink[0] : hazard[0],
          [0.28, 0.14, length / 8],
          [side * (width / 2), height + 0.08, ((i + 0.5) / 8 - 0.5) * length]
        )
      ),
    ]),
  ]);
};

/** The part of a crusher that does not move: the beam on the posts and the warning frame on the floor. */
export const createCrusherFrameGeometry = (
  { halfWidth, halfLength }: CrusherData,
  top: number,
  { navy, hazard, ink, rust }: Ramps
): BufferGeometry => {
  const width = halfWidth * 2;
  const length = halfLength * 2;
  return merge([
    box(navy[1], [width + 2, 0.7, 1.4], [0, top, 0]),
    box(rust[2], [width + 2.04, 0.2, 1.44], [0, top + 0.2, 0]),
    ...[-1, 1].flatMap((side) =>
      stripes([hazard[0], ink[0]], width, (hex, x, size) =>
        box(hex, [size, 0.03, 0.4], [x, 0, side * halfLength])
      )
    ),
    ...[-1, 1].flatMap((side) =>
      stripes([hazard[0], ink[0]], length, (hex, z, size) =>
        box(hex, [0.4, 0.03, size], [side * (halfWidth - 0.2), 0, z])
      )
    ),
  ]);
};

/** The plate with its two pistons. Its lower side is at 0. */
export const createCrusherPlateGeometry = (
  { halfWidth, halfLength }: CrusherData,
  { ground, scrap, hazard, ink, rust }: Ramps
): BufferGeometry => {
  const width = halfWidth * 2 - 0.3;
  const length = halfLength * 2;
  return merge([
    box(ground[3], [width, 0.7, length], [0, 0.2, 0]),
    box(rust[1], [width - 0.5, 0.2, length - 0.5], [0, 0, 0]),
    ...[-1, 1].flatMap((side) => [
      ...stripes([hazard[0], ink[0]], width, (hex, x, size) =>
        box(hex, [size, 0.45, 0.08], [x, 0.35, side * (length / 2)])
      ),
      box(scrap[1], [0.5, 4, 0.5], [side * width * 0.28, 0.9, 0]),
      box(ink[0], [0.9, 0.35, 0.9], [side * width * 0.28, 0.9, 0]),
    ]),
  ]);
};

/** The rings of a pit, as shares of its radius, and the sectors of its circle. */
const PIT_RINGS = [0.3, 0.6, 0.85, 1];
const PIT_SECTORS = 24;
/** Keeps the burned ground above the floor, in meters. */
const PIT_LIFT = 0.06;

/** Burned ground with embers and a warning edge. It follows the floor, because the pits of the Stadium are on a slope. */
export const createPitGeometry = (
  { x, z, radius }: PitData,
  floorAt: (x: number, z: number) => number,
  { ink, hazard, brown }: Ramps
): BufferGeometry => {
  const at = (share: number, sector: number): Point => {
    const angle = (sector / PIT_SECTORS) * Math.PI * 2;
    const dx = Math.cos(angle) * radius * share;
    const dz = Math.sin(angle) * radius * share;
    return [dx, floorAt(x + dx, z + dz) + PIT_LIFT, dz];
  };
  const parts: BufferGeometry[] = [];
  PIT_RINGS.forEach((outer, ring) => {
    const inner = ring > 0 ? PIT_RINGS[ring - 1] : 0;
    const edge = ring === PIT_RINGS.length - 1;
    for (let i = 0; i < PIT_SECTORS; i++) {
      const [a, b] = [at(inner, i), at(inner, i + 1)];
      const [c, d] = [at(outer, i), at(outer, i + 1)];
      const geometry = new BufferGeometry();
      geometry.setAttribute(
        "position",
        new Float32BufferAttribute(
          // The center has only one triangle for each sector.
          inner > 0 ? [a, d, c, a, b, d].flat() : [a, d, c].flat(),
          3
        )
      );
      const ember = (i * 7 + ring * 5) % 6 === 0;
      const ground = ember
        ? hazard[0]
        : pick([ink[0], brown[0], ink[0]], i, ring);
      const stripe = Math.floor(i / 2) % 2 ? ink[0] : hazard[1];
      parts.push(paint(geometry, edge ? stripe : ground));
    }
  });
  return merge(parts);
};

/** The length of a spike, in meters. The wall is the collider, so a truck covers the spikes when it touches the wall. */
const SPIKE_LENGTH = 0.8;

/** A dark plate with two rows of steel spikes, and warning stripes on the floor. The spikes point to +Z. */
export const createSpikesGeometry = (
  { width }: SpikesData,
  height: number,
  { ink, chrome, navy, hazard }: Ramps
): BufferGeometry => {
  const count = Math.round(width);
  const spike = (
    hex: string,
    radius: number,
    from: number,
    x: number,
    y: number
  ) => {
    const length = SPIKE_LENGTH - from;
    return paint(
      new ConeGeometry(radius, length, 4)
        .rotateX(Math.PI / 2)
        .translate(x, y, from + length / 2),
      hex
    );
  };
  return merge([
    box(ink[0], [width, height, 0.12], [0, 0, 0.04]),
    ...[0.3, 0.75].flatMap((share, row) =>
      Array.from({ length: count - row }, (_, i) => {
        const x = i + 0.5 + row / 2 - count / 2;
        const y = height * share;
        return [
          box(navy[1], [0.5, 0.4, 0.1], [x, y - 0.2, 0.12]),
          spike(chrome[1], 0.22, 0.12, x, y),
        ];
      }).flat()
    ),
    ...stripes([hazard[1], ink[0]], width, (hex, x, size) =>
      box(hex, [size, 0.03, 0.6], [x, 0, 1.3])
    ),
    ...stripes([hazard[1], ink[0]], width, (hex, x, size) =>
      box(hex, [size, 0.16, 0.5], [x, height, -0.25])
    ),
  ]);
};

export const RAMP_LOOKS: Partial<
  Record<string, (ramp: RampData, ramps: Ramps) => BufferGeometry>
> = {
  plates: createPlateRamp,
  transporter: createTransporterRamp,
  concrete: createConcreteRamp,
  dirt: createDirtRamp,
};

export const BLOCK_LOOKS: Partial<
  Record<string, (block: BlockData, ramps: Ramps) => BufferGeometry>
> = {
  cubes: createCubes,
  container: createContainer,
  lampBase: createLampBase,
  deck: createDeck,
  island: createIsland,
  press: createPress,
};

/** The movable car. `body` has the colors of the paint, from dark to light. The center is on the floor. */
export const createCarShape = (
  [low, high]: readonly [string, string],
  { ink, ground, chrome, blood }: Ramps
): BufferGeometry =>
  merge([
    ...[-0.8, 0.8].flatMap((x) =>
      [-1.35, 1.35].map((z) => box(ink[0], [0.32, 0.62, 0.62], [x, 0, z]))
    ),
    box(low, [1.86, 0.4, 4.36], [0, 0.28, 0]),
    box(high, [1.8, 0.28, 4.3], [0, 0.66, 0]),
    box(ink[0], [1.6, 0.46, 2.5], [0, 0.94, -0.25], 0.72),
    box(high, [1.52, 0.1, 1.7], [0, 1.4, -0.25]),
    box(low, [1.2, 0.03, 1], [0, 0.94, 1.55]),
    ...[-0.62, 0.62].flatMap((x) => [
      box(chrome[1], [0.36, 0.18, 0.08], [x, 0.62, 2.17]),
      box(blood[0], [0.36, 0.18, 0.08], [x, 0.62, -2.17]),
    ]),
    box(ground[0], [1.7, 0.16, 0.1], [0, 0.36, 2.18]),
  ]);

/** The same car after a truck was on it. */
export const createFlatCarShape = (
  [low, high]: readonly [string, string],
  { ink, ground, chrome }: Ramps
): BufferGeometry =>
  merge([
    ...[-0.9, 0.85].flatMap((x, i) =>
      [-1.45, 1.3].map((z) =>
        box(ink[0], [0.5, 0.3, 0.66], [x, 0, z + i * 0.15])
      )
    ),
    box(low, [1.9, 0.3, 4.3], [0, 0.12, 0]),
    box(high, [1.75, 0.12, 1.3], [0.06, 0.42, 1.4]),
    box(high, [1.7, 0.1, 0.9], [-0.05, 0.42, -1.6]),
    box(ink[0], [1.8, 0.14, 2.1], [0, 0.42, -0.1]),
    box(low, [1.5, 0.12, 1.1], [0.12, 0.56, -0.3]),
    box(high, [0.8, 0.12, 0.8], [-0.35, 0.6, 0.1]),
    box(ground[0], [0.7, 0.05, 0.6], [0.3, 0.54, 1.5]),
    ...[
      [-0.8, 0.9],
      [0.5, 0.75],
      [0.1, -1.1],
    ].map(([x, z]) => box(chrome[0], [0.16, 0.08, 0.16], [x, 0.55, z])),
  ]);

const createBarrelShape = ({ hazard, ink, chrome, brown }: Ramps) =>
  merge([
    drum(hazard[0], 0.42, 1.15, 0),
    drum(brown[1], 0.46, 0.08, 0.02),
    drum(chrome[0], 0.44, 0.24, 0.45),
    drum(brown[1], 0.46, 0.08, 0.3),
    drum(brown[1], 0.46, 0.08, 0.78),
    drum(ink[0], 0.34, 0.02, 1.14),
  ]);

/** The number of stripes around an explosive barrel, on the floor. */
const BARREL_STRIPES = 10;

/** Red with a yellow band. `bright` is the blink of the fuse. */
export const createExplosiveBarrelShape = (
  { blood, volt, ink, chrome }: Ramps,
  bright: boolean
): BufferGeometry => {
  const body = bright ? chrome[1] : blood[2];
  const band = bright ? chrome[1] : volt[0];
  return merge([
    drum(body, 0.43, 1.18, 0),
    drum(ink[0], 0.46, 0.08, 0.04),
    drum(band, 0.45, 0.3, 0.45),
    drum(ink[0], 0.46, 0.08, 1.08),
    drum(band, 0.2, 0.04, 1.18),
  ]);
};

/** The warning stripes around the first place of an explosive barrel. */
export const createBarrelStripes = ({ ink, hazard }: Ramps): BufferGeometry =>
  merge(
    Array.from({ length: BARREL_STRIPES }, (_, i) =>
      box(
        i % 2 ? ink[0] : hazard[1],
        [0.55, 0.05, 0.3],
        [0, 0.02, 0.95]
      ).rotateY((i / BARREL_STRIPES) * Math.PI * 2)
    )
  );

const createTireStackShape = ({ ink, ground, chrome, blood }: Ramps) =>
  merge(
    [0, 1, 2, 3].flatMap((i) => [
      drum(
        i === 2 ? chrome[0] : i === 1 ? blood[0] : ink[0],
        0.75,
        0.34,
        i * 0.4
      ),
      drum(ground[1], 0.6, 0.06, i * 0.4 + 0.34),
      drum(ink[0], 0.34, 0.01, i * 0.4 + 0.4),
    ])
  );

const createCartShape = ({ chrome, ink, blood }: Ramps) =>
  merge([
    ...[-0.32, 0.32].flatMap((x) =>
      [-0.45, 0.45].map((z) => box(ink[0], [0.12, 0.16, 0.16], [x, 0, z]))
    ),
    box(chrome[0], [0.7, 0.08, 1.1], [0, 0.2, 0]),
    box(ink[0], [0.6, 0.1, 0.9], [0, 0.5, 0.05]),
    ...[-0.36, 0.36].map((x) =>
      box(chrome[0], [0.08, 0.5, 1.05], [x, 0.45, 0])
    ),
    box(chrome[1], [0.72, 0.5, 0.08], [0, 0.45, 0.52]),
    box(blood[1], [0.8, 0.12, 0.12], [0, 0.98, -0.56]),
  ]);

/** The long side of a flat object is along Z. Refer to `movables` in `obstacles.json` for the sizes. */
const createRailingShape = ({ chrome, hazard, ink }: Ramps) =>
  merge([
    ...[-1.15, 0, 1.15].map((z) => box(ink[0], [0.2, 0.9, 0.2], [0, 0, z])),
    box(chrome[1], [0.14, 0.2, 2.6], [0, 0.8, 0]),
    box(hazard[1], [0.14, 0.2, 2.6], [0, 0.4, 0]),
  ]);

const createLampPostShape = ({ chrome, ink, volt, hazard }: Ramps) =>
  merge([
    drum(hazard[1], 0.36, 0.5, 0),
    drum(chrome[0], 0.14, 4.2, 0.5),
    box(ink[0], [0.3, 0.15, 1.7], [0, 4.62, 0]),
    ...[-0.65, 0.65].map((z) => box(volt[1], [0.5, 0.18, 0.55], [0, 4.44, z])),
  ]);

const createConeShape = ({ hazard, chrome }: Ramps) =>
  merge([
    box(hazard[0], [0.6, 0.1, 0.6], [0, 0, 0]),
    paint(new ConeGeometry(0.26, 0.75, 7).translate(0, 0.45, 0), hazard[1]),
    drum(chrome[1], 0.19, 0.16, 0.32),
  ]);

const createSignShape = ({ chrome, ink, blue }: Ramps) =>
  merge([
    drum(ink[0], 0.3, 0.15, 0),
    drum(chrome[0], 0.08, 1.5, 0.1),
    box(blue[1], [0.12, 0.8, 0.8], [0, 1.4, 0]),
    ...[-0.12, 0.12].flatMap((x) => [
      box(chrome[1], [0.04, 0.56, 0.14], [x * 0.6, 1.52, -0.14]),
      box(chrome[1], [0.04, 0.3, 0.3], [x * 0.6, 1.78, 0.06]),
    ]),
  ]);

const createBoardShape = ({ chrome, blood, blue, ink, volt }: Ramps) =>
  merge([
    ...[-1.2, 1.2].map((z) => box(ink[0], [0.4, 0.2, 0.16], [0, 0, z])),
    box(chrome[1], [0.16, 0.9, 3], [0, 0.15, 0]),
    ...[-0.09, 0.09].flatMap((x) => [
      box(blood[2], [0.04, 0.55, 1.2], [x, 0.32, -0.75]),
      box(blue[1], [0.04, 0.55, 1.2], [x, 0.32, 0.75]),
      box(volt[1], [0.05, 0.25, 0.5], [x, 0.46, 0]),
    ]),
  ]);

const createBaleShape = ({ volt, brown }: Ramps) =>
  merge([
    box(brown[3], [1, 0.85, 1.6], [0, 0, 0]),
    box(volt[0], [0.9, 0.06, 1.5], [0, 0.85, 0]),
    ...[-0.4, 0.4].map((z) => box(brown[1], [1.04, 0.92, 0.1], [0, 0, z])),
  ]);

const createFenceShape = ({ chrome, rust, ink }: Ramps) =>
  merge([
    ...[-1.4, 1.4].map((z) => box(ink[0], [0.16, 1.8, 0.16], [0, 0, z])),
    ...[-1, -0.5, 0, 0.5, 1].map((z, i) =>
      box(i % 2 ? rust[3] : chrome[0], [0.1, 1.55, 0.46], [0, 0.12, z])
    ),
    box(rust[1], [0.18, 0.14, 2.9], [0, 1.2, 0]),
  ]);

const createPalletShape = ({ brown }: Ramps) =>
  merge([
    ...[-0.5, 0, 0.5].map((x) => box(brown[1], [0.14, 0.2, 1.3], [x, 0, 0])),
    ...[-0.52, -0.17, 0.18, 0.53].map((z) =>
      box(brown[3], [1.3, 0.1, 0.24], [0, 0.2, z])
    ),
  ]);

const createScrapShape = ({ rust, chrome, ink }: Ramps) =>
  merge([
    box(rust[2], [0.95, 0.2, 1.5], [0, 0, 0]),
    box(chrome[0], [0.5, 0.25, 0.7], [0.15, 0.2, -0.3]),
    box(ink[0], [0.4, 0.2, 0.5], [-0.2, 0.2, 0.45]),
    box(rust[3], [0.2, 0.12, 1.2], [-0.35, 0.3, 0]),
  ]);

/** The number of different cars. The index of a car selects its paint. */
export const CAR_PAINTS = 4;

export const carPaint = (
  { blood, chrome, navy, teal, brown }: Ramps,
  index: number
): readonly [string, string] => {
  const paints = [
    [blood[0], blood[0]],
    [navy[2], chrome[0]],
    [teal[0], teal[1]],
    [brown[1], brown[2]],
  ] as const;
  return paints[index % CAR_PAINTS];
};

export const MOVABLE_SHAPES: Record<string, (ramps: Ramps) => BufferGeometry> =
  {
    barrel: createBarrelShape,
    tires: createTireStackShape,
    cart: createCartShape,
    railing: createRailingShape,
    lampPost: createLampPostShape,
    cone: createConeShape,
    sign: createSignShape,
    board: createBoardShape,
    bale: createBaleShape,
    fence: createFenceShape,
    pallet: createPalletShape,
    scrap: createScrapShape,
  };

const createWreckingBall = ({ ink, chrome, hazard }: Ramps) =>
  merge([
    paint(new SphereGeometry(1.5, 10, 7).translate(0, 1.9, 0), ink[0]),
    paint(
      new CylinderGeometry(1.53, 1.53, 0.35, 10).translate(0, 1.9, 0),
      hazard[1]
    ),
    drum(chrome[0], 0.35, 0.5, 3.3),
    drum(chrome[0], 0.14, 10, 3.6),
  ]);

/** A shuttle with a cab at both ends, because it goes back without a turn. */
const createShuttle = ({ ink, chrome, volt, blood, hazard }: Ramps) =>
  merge([
    ...[-1.1, 1.1].flatMap((x) =>
      [-2.1, 2.1].map((z) => box(ink[0], [0.4, 0.9, 0.9], [x, 0, z]))
    ),
    box(volt[0], [2.5, 1, 6.6], [0, 0.45, 0]),
    box(ink[0], [2.4, 0.75, 6.3], [0, 1.45, 0]),
    ...[-2, 0, 2].flatMap((z) =>
      [-1.21, 1.21].map((x) => box(volt[0], [0.06, 0.75, 0.3], [x, 1.45, z]))
    ),
    box(chrome[1], [2.5, 0.25, 6.5], [0, 2.2, 0]),
    box(hazard[1], [0.9, 0.3, 0.5], [0, 2.45, 0]),
    ...[-3.4, 3.4].flatMap((z) => [
      box(ink[0], [2.6, 0.45, 0.3], [0, 0.3, z]),
      ...[-0.8, 0.8].map((x) =>
        box(z > 0 ? chrome[1] : blood[2], [0.4, 0.25, 0.1], [x, 0.9, z])
      ),
    ]),
  ]);

/** A padded arm on a motor. */
const createSweeper = ({ ink, blood, chrome, hazard }: Ramps) =>
  merge([
    drum(ink[0], 1.5, 0.5, 0),
    drum(hazard[1], 1.1, 1.3, 0.5),
    drum(ink[0], 0.6, 0.4, 1.8),
    ...Array.from({ length: 10 }, (_, i) =>
      box(
        i % 2 ? chrome[1] : blood[2],
        [1, 0.9, 1.5],
        [0, 0.8, (i - 4.5) * 1.5]
      )
    ),
    ...[-7.9, 7.9].map((z) => box(ink[0], [1.2, 1.1, 0.5], [0, 0.7, z])),
  ]);

/** A thick spring with a bright cap. */
const createBumper = ({ ink, chrome, blood, volt }: Ramps) =>
  merge([
    drum(ink[0], 1.35, 0.25, 0),
    ...[0.3, 0.6, 0.9].flatMap((y) => [
      drum(chrome[1], 1.05, 0.15, y),
      drum(ink[0], 0.85, 0.15, y + 0.15),
    ]),
    drum(blood[2], 1.25, 0.5, 1.2),
    drum(volt[1], 0.8, 0.1, 1.7),
  ]);

/** The movers of `src/sim/obstacles/movers.ts`. Each one stands on y = 0 and points to +Z. */
export const MOVER_SHAPES: Record<string, (ramps: Ramps) => BufferGeometry> = {
  wreckingBall: createWreckingBall,
  shuttle: createShuttle,
  sweeper: createSweeper,
  bumper: createBumper,
};
