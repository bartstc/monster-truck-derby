import { type EntityId, type TruckState } from "@/sim/types";

import { ART_H, ART_W } from "./art-resolution";
import { createOverlay, fitOverlay } from "./overlay-canvas";
import { type Ramps } from "./paint-map";

/** The data in `src/data/pointers.json`. */
export interface PointerTuning {
  /** The number of the nearest trucks that can have an arrow. */
  count: number;
  /** The ring of the arrows around the truck, in art pixels. */
  radiusX: number;
  radiusY: number;
}

/** A color of the palette. */
export interface MarkerColor {
  ramp: string;
  step: number;
}

/** A place on the art canvas, in art pixels. */
export interface ArtPoint {
  x: number;
  y: number;
}

/** The arrow has this number of baked directions. */
export const DIRECTIONS = 32;
/** From the center of the arrow to its point, in art pixels. The nearest truck has the large arrow. */
const LARGE = 9;
const SMALL = 6;

/** The baked direction for a vector on the screen. 0 is to the right, and the direction turns with the clock. */
export const directionOf = (dx: number, dy: number): number => {
  const turn = Math.atan2(dy, dx) / (Math.PI * 2);
  return (Math.round(turn * DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
};

/** The index of the smallest distance, or -1 when no distance is finite. */
export const nearestIndex = (distances: readonly number[]): number => {
  let best = -1;
  for (let i = 0; i < distances.length; i++) {
    if (distances[i] < (best < 0 ? Infinity : distances[best])) best = i;
  }
  return best;
};

/** All directions of an arrow in one row. Each pixel is full or empty, so no soft pixel reaches the screen. */
const bakeArrows = (size: number, fill: string, ink: string) => {
  /** Space for the back corners and the outline in each direction. */
  const box = Math.ceil(size * 1.5) * 2 + 3;
  const canvas = document.createElement("canvas");
  canvas.width = box * DIRECTIONS;
  canvas.height = box;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The browser has no 2D canvas");
  const center = (box - 1) / 2;
  /** An arrow head with a notch in its back. `along` goes to the point. */
  const inside = (along: number, across: number): boolean => {
    const side = Math.abs(across);
    return along <= size - side * 1.8 && along >= -size * 0.7 + side * -0.3 + 2;
  };
  for (let direction = 0; direction < DIRECTIONS; direction++) {
    const angle = (direction / DIRECTIONS) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const has = (x: number, y: number): boolean =>
      inside(x * cos + y * sin, y * cos - x * sin);
    for (let y = -center; y <= center; y++) {
      for (let x = -center; x <= center; x++) {
        const full = has(x, y);
        const edge = has(x - 1, y) || has(x + 1, y);
        if (!full && !edge && !has(x, y - 1) && !has(x, y + 1)) continue;
        context.fillStyle = full ? fill : ink;
        context.fillRect(direction * box + x + center, y + center, 1, 1);
      }
    }
  }
  return { canvas, box };
};

/**
 * Arrows on a ring around the truck of the player. They point to the nearest trucks that are not on the screen.
 * AIDEV-NOTE: It is a canvas over the scene as `StrikePaint`, because the arrows move in each frame and React must not.
 */
export class TruckPointers {
  private readonly context: CanvasRenderingContext2D;
  private readonly resizeObserver: ResizeObserver;
  /** One large and one small arrow for each marker color. */
  private readonly arrows: Record<
    "large" | "small",
    ReturnType<typeof bakeArrows>
  >[];
  /** The same index as the trucks. `Infinity` for a truck without an arrow. */
  private readonly distances: number[] = [];
  private readonly center: ArtPoint = { x: 0, y: 0 };
  private readonly target: ArtPoint = { x: 0, y: 0 };

  constructor(
    container: HTMLElement,
    ramps: Ramps,
    colors: readonly MarkerColor[],
    private readonly tuning: PointerTuning
  ) {
    this.context = createOverlay(container);
    this.resizeObserver = new ResizeObserver(() =>
      fitOverlay(this.context.canvas, container)
    );
    this.resizeObserver.observe(container);
    this.arrows = colors.map(({ ramp, step }) => ({
      large: bakeArrows(LARGE, ramps[ramp][step], ramps.ink[0]),
      small: bakeArrows(SMALL, ramps[ramp][step], ramps.ink[0]),
    }));
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.context.canvas.remove();
  }

  clear(): void {
    this.context.clearRect(0, 0, ART_W, ART_H);
  }

  /**
   * Run it in each frame, after the scene. `markers` has the index of the color of each truck. `place` writes the place of
   * a truck on the art canvas.
   */
  draw(
    trucks: readonly Readonly<TruckState>[],
    markers: readonly number[],
    fromId: EntityId,
    place: (id: EntityId, out: ArtPoint) => void
  ): void {
    this.clear();
    const { distances, center, target, tuning } = this;
    const from = trucks[fromId - 1];
    place(fromId, center);
    distances.length = trucks.length;
    for (let i = 0; i < trucks.length; i++) {
      const { id, hp, pos } = trucks[i];
      distances[i] =
        id === fromId || hp === 0
          ? Infinity
          : Math.hypot(pos.x - from.pos.x, pos.z - from.pos.z);
    }
    for (let rank = 0; rank < tuning.count; rank++) {
      const index = nearestIndex(distances);
      if (index < 0) return;
      distances[index] = Infinity;
      place(trucks[index].id, target);
      const { x, y } = target;
      if (x >= 0 && y >= 0 && x < ART_W && y < ART_H) continue;
      const { large, small } = this.arrows[markers[index]];
      this.drawArrow(x - center.x, y - center.y, rank === 0 ? large : small);
    }
  }

  private drawArrow(
    dx: number,
    dy: number,
    { canvas, box }: ReturnType<typeof bakeArrows>
  ): void {
    const { context, center, tuning } = this;
    const length = Math.hypot(dx, dy);
    const x = center.x + (dx / length) * tuning.radiusX - box / 2;
    const y = center.y + (dy / length) * tuning.radiusY - box / 2;
    const left = directionOf(dx, dy) * box;
    context.drawImage(
      canvas,
      left,
      0,
      box,
      box,
      Math.round(x),
      Math.round(y),
      box,
      box
    );
  }
}
