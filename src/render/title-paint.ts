import { ART_H, ART_W } from "./art-resolution";
import { createOverlay, fitOverlay } from "./overlay-canvas";
import { type Ramps } from "./paint-map";
import {
  bakeStrike,
  createStrikeFont,
  type StrikePicture,
} from "./strike-sprites";

const TITLE = "Monster Truck Derby";
/** One line that ends before the list of the setup. In art pixels. */
const LINE = { size: 48, maxWidth: 270 };
/** From the top of the screen to the letters, in art pixels. */
const TOP = 8;

/**
 * The name of the game in the menu of a computer, as a graffiti piece like the callouts of the strikes.
 * AIDEV-NOTE: The `h1` of the menu stays in the page for assistive technology, but its CSS hides it on a computer.
 */
export class TitlePaint {
  private readonly context: CanvasRenderingContext2D;
  private readonly resizeObserver: ResizeObserver;
  private readonly font = createStrikeFont(3);
  private picture: StrikePicture | null = null;
  private visible = false;
  private disposed = false;

  constructor(container: HTMLElement, ramps: Ramps) {
    this.context = createOverlay(container);
    this.resizeObserver = new ResizeObserver(() =>
      fitOverlay(this.context.canvas, container)
    );
    this.resizeObserver.observe(container);
    this.load(ramps).catch(console.error);
  }

  show(visible: boolean): void {
    if (visible === this.visible) return;
    this.visible = visible;
    this.draw();
  }

  dispose(): void {
    this.disposed = true;
    this.resizeObserver.disconnect();
    document.fonts.delete(this.font);
    this.context.canvas.remove();
  }

  private async load(ramps: Ramps): Promise<void> {
    // The fallback font draws the title when the file does not load.
    await this.font.load().catch(console.error);
    if (this.disposed) return;
    document.fonts.add(this.font);
    this.picture = bakeStrike(
      TITLE,
      3,
      false,
      {
        ink: ramps.ink[0],
        paper: ramps.bone[0],
        main: ramps.magenta[1],
        bright: ramps.magenta[2],
        cool: ramps.cyan[1],
        deep: ramps.violet[1],
        off: ramps.navy[2],
      },
      LINE
    );
    this.draw();
  }

  private draw(): void {
    const { context, picture } = this;
    context.clearRect(0, 0, ART_W, ART_H);
    if (!picture || !this.visible) return;
    const { outline, letters, left, right, top } = picture;
    context.save();
    context.translate(
      Math.round((ART_W - left - right) / 2),
      Math.round(TOP - top)
    );
    if (outline) context.drawImage(outline, 0, 0);
    for (const { canvas, x, y } of letters) context.drawImage(canvas, x, y);
    context.restore();
  }
}
