import pixelFont from "@/data/pixel-font.json";
import { type EntityId } from "@/sim/types";

import { ART_H, ART_W } from "./art-resolution";
import { createOverlay, fitOverlay } from "./overlay-canvas";
import { type Ramps } from "./paint-map";
import { type ArtPoint } from "./truck-pointers";

const GLYPHS: Record<string, string[]> = pixelFont;
/** One letter with the space after it, in art pixels. */
const ADVANCE = 6;
const HEIGHT = 7;
/** From the center of the HP bar to the lowest pixel of the outline, in art pixels. */
const GAP = 3;

/** The name with an outline of one pixel, so that it is readable on each ground. */
const bakeName = (
  name: string,
  fill: string,
  ink: string
): HTMLCanvasElement => {
  const chars = [...name.toUpperCase()].filter((c) => c in GLYPHS);
  const canvas = document.createElement("canvas");
  canvas.width = chars.length * ADVANCE + 1;
  canvas.height = HEIGHT + 2;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The browser has no 2D canvas");
  const drawPixels = (grow: number): void => {
    chars.forEach((char, i) => {
      GLYPHS[char].forEach((row, y) => {
        [...row].forEach((bit, x) => {
          if (bit !== "1") return;
          const size = 1 + grow * 2;
          context.fillRect(
            i * ADVANCE + x + 1 - grow,
            y + 1 - grow,
            size,
            size
          );
        });
      });
    });
  };
  context.fillStyle = ink;
  drawPixels(1);
  context.fillStyle = fill;
  drawPixels(0);
  return canvas;
};

/** The name above the HP bar of each truck, on a canvas over the scene as `TruckPointers`. */
export class TruckNames {
  private readonly context: CanvasRenderingContext2D;
  private readonly resizeObserver: ResizeObserver;
  /** The index is the id - 1. */
  private names: HTMLCanvasElement[] = [];
  private readonly bar: ArtPoint = { x: 0, y: 0 };

  constructor(
    container: HTMLElement,
    private readonly ramps: Ramps
  ) {
    this.context = createOverlay(container);
    this.resizeObserver = new ResizeObserver(() =>
      fitOverlay(this.context.canvas, container)
    );
    this.resizeObserver.observe(container);
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.context.canvas.remove();
  }

  setNames(names: readonly string[]): void {
    const { chrome, ink } = this.ramps;
    this.names = names.map((name) => bakeName(name, chrome[1], ink[0]));
  }

  /** Run it in each frame, after the scene. `placeBar` returns false for a truck without a visible HP bar. */
  draw(placeBar: (id: EntityId, out: ArtPoint) => boolean): void {
    const { context, names, bar } = this;
    context.clearRect(0, 0, ART_W, ART_H);
    for (let i = 0; i < names.length; i++) {
      if (!placeBar(i + 1, bar)) continue;
      const { width, height } = names[i];
      context.drawImage(
        names[i],
        Math.round(bar.x - width / 2),
        Math.round(bar.y) - GAP - height
      );
    }
  }
}
