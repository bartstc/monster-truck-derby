import { ART_H, ART_W, integerScale } from "./art-resolution";
import { type Ramps } from "./paint-map";
import {
  BAYER,
  bakeStrike,
  CALLOUT_SIZE,
  CROWN_H,
  CROWN_W,
  type PaintColors,
  type Stars,
  STRIKE_FONTS,
  type StrikePicture,
} from "./strike-sprites";

export type { Stars };

export interface StrikeLabel {
  label: string;
  minStars: number;
  maxStars: number;
  /** The callout has a crown. */
  crown: boolean;
}

export interface CalloutTuning {
  /** The paint comes in, stays, and dissolves. */
  inTicks: number;
  holdTicks: number;
  outTicks: number;
  /** The shake of the camera in whole art pixels. */
  shakePx: number;
  /** The picture stops for this number of 1/60 s. */
  hitStopFrames: number;
}

/** The part of `src/data/strikes.json` that the paint needs. */
export interface StrikePaintTuning {
  callout: Record<Stars, CalloutTuning>;
  strikes: Record<string, StrikeLabel>;
}

const LEVELS: readonly Stars[] = [1, 2, 3];
/** The tick when the first star appears. */
const STAR_START: Record<Stars, number> = { 1: 6, 2: 10, 3: 20 };
/** Between two stars, and between the letters and the stars. In art pixels. */
const STAR_GAP: Record<Stars, number> = { 1: 5, 2: 7, 3: 9 };
const STAR_DROP: Record<Stars, number> = { 1: 20, 2: 17, 3: 19 };
/** From the left edge of the screen to the letters. The crown and the cloud use this space. In art pixels. */
const MARGIN_LEFT = 20;
/**
 * The callout stays above the map and the speedometer.
 * AIDEV-NOTE: In CSS pixels, because the HUD does not scale with the canvas. Refer to `Minimap.module.css`.
 */
const HUD_HEIGHT = 160;
/** On a touch screen, the HUD is at the top. The callout stays above the steer arrows. Refer to `TouchControls.module.css`. */
const TOUCH_QUERY = "(pointer: coarse)";
const ARROWS_HEIGHT = 92;
/** The game does not wait longer for the fonts of the callouts. */
const FONT_WAIT_MS = 5000;

const clamp = (value: number): number => Math.max(0, Math.min(1, value));

/** Draws a picture with its center in place. The size changes in whole pixels. */
const stamp = (
  context: CanvasRenderingContext2D,
  picture: HTMLCanvasElement,
  x: number,
  y: number,
  scale: number
): void => {
  const { width, height } = picture;
  context.drawImage(
    picture,
    Math.round(x + (width - width * scale) / 2),
    Math.round(y + (height - height * scale) / 2),
    Math.round(width * scale),
    Math.round(height * scale)
  );
};

/** 16 patterns. Each one has one more pixel of the 4×4 dither than the previous one. */
const createDissolve = (context: CanvasRenderingContext2D): CanvasPattern[] =>
  BAYER.map((_, level) => {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 4;
    const tileContext = tile.getContext("2d");
    BAYER.forEach((order, i) => {
      if (order <= level) tileContext?.fillRect(i % 4, i >> 2, 1, 1);
    });
    const pattern = context.createPattern(tile, "repeat");
    if (!pattern) throw new Error("The browser has no canvas pattern");
    return pattern;
  });

/**
 * The graffiti callouts of the strikes. It is a second canvas over the scene, with the same art pixels.
 * AIDEV-NOTE: The paint is not in the pipeline, because the outlines, the bloom and the weather must not change it. All
 * its colors come from the palette, so the palette step is not necessary.
 */
export class StrikePaint {
  private readonly canvas = document.createElement("canvas");
  private readonly context: CanvasRenderingContext2D;
  private readonly dissolve: CanvasPattern[];
  private readonly colors: PaintColors;
  /** Three stars have a red main color. */
  private readonly pieceColors: PaintColors;
  private readonly fonts: FontFace[];
  private readonly pictures = new Map<string, StrikePicture>();
  /** The callouts that have no picture yet. `draw` paints one in each quiet frame. */
  private readonly queue: { rule: StrikeLabel; stars: Stars }[] = [];
  private readonly resizeObserver: ResizeObserver;
  private picture: StrikePicture | null = null;
  /** The free height above the HUD, in art pixels. */
  private floorY = ART_H;
  private startTick = 0;
  private drawnTick = -1;
  private fontsReady = false;
  private disposed = false;

  constructor(
    private readonly container: HTMLElement,
    ramps: Ramps,
    private readonly tuning: StrikePaintTuning
  ) {
    const { canvas } = this;
    canvas.width = ART_W;
    canvas.height = ART_H;
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.imageRendering = "pixelated";
    canvas.style.pointerEvents = "none";
    // A layer of its own, so that a browser cannot draw it below the WebGL canvas.
    canvas.style.willChange = "transform";
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The browser has no 2D canvas");
    context.imageSmoothingEnabled = false;
    this.context = context;
    this.dissolve = createDissolve(context);
    this.colors = {
      ink: ramps.ink[0],
      paper: ramps.bone[0],
      main: ramps.hazard[1],
      bright: ramps.volt[1],
      cool: ramps.cyan[1],
      deep: ramps.violet[1],
      off: ramps.navy[2],
    };
    this.pieceColors = { ...this.colors, main: ramps.blood[2] };
    for (const rule of Object.values(tuning.strikes)) {
      for (const stars of LEVELS) {
        if (stars < rule.minStars || stars > rule.maxStars) continue;
        this.queue.push({ rule, stars });
      }
    }
    this.fonts = LEVELS.map(
      (stars) =>
        new FontFace(
          STRIKE_FONTS[stars].family,
          `url(${import.meta.env.BASE_URL}${STRIKE_FONTS[stars].url.slice(1)})`
        )
    );
    this.loadFonts().catch(console.error);
    container.append(canvas);
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(container);
  }

  /** Starts a callout. It replaces the callout on the screen. */
  show(rule: StrikeLabel, stars: Stars, tick: number): void {
    if (!this.fontsReady) return;
    this.picture = this.pictureOf(rule, stars);
    this.startTick = tick;
    this.drawnTick = -1;
  }

  /** Removes the callout. */
  clear(): void {
    this.picture = null;
    this.context.clearRect(0, 0, ART_W, ART_H);
  }

  /** Run it in each frame. It draws only when the tick is new. */
  draw(tick: number): void {
    if (tick === this.drawnTick) return;
    this.drawnTick = tick;
    if (!this.picture) {
      const next = this.fontsReady ? this.queue.pop() : undefined;
      if (next) this.pictureOf(next.rule, next.stars);
      return;
    }
    const { stars } = this.picture;
    const { inTicks, holdTicks, outTicks } = this.tuning.callout[stars];
    const age = tick - this.startTick;
    const end = inTicks + holdTicks;
    if (age >= end + outTicks) {
      this.clear();
      return;
    }
    this.context.clearRect(0, 0, ART_W, ART_H);
    this.context.save();
    this.moveToCorner(this.picture);
    this.drawSpray(this.picture, age);
    if (stars === 1) this.drawTag(this.picture, age);
    else this.drawLetters(this.picture, age);
    this.drawStars(this.picture, age);
    this.context.restore();
    if (age > end) this.drawDissolve((age - end) / outTicks);
  }

  /** You can call this more than once. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObserver.disconnect();
    for (const font of this.fonts) document.fonts.delete(font);
    this.pictures.clear();
    this.canvas.remove();
  }

  private async loadFonts(): Promise<void> {
    // AIDEV-NOTE: A font that fails or never loads must not hide the callouts. Its letters then use the fallback font.
    const loads = this.fonts.map(async (font) => {
      await font.load();
      if (!this.disposed) document.fonts.add(font);
    });
    const results = await Promise.race([
      Promise.allSettled(loads),
      new Promise<[]>((resolve) => setTimeout(resolve, FONT_WAIT_MS, [])),
    ]);
    if (this.disposed) return;
    this.fontsReady = true;
    for (const result of results) {
      if (result.status === "rejected") console.error(result.reason);
    }
  }

  private pictureOf(rule: StrikeLabel, stars: Stars): StrikePicture {
    const key = `${rule.label}${stars}`;
    const known = this.pictures.get(key);
    if (known) return known;
    const colors = stars === 3 ? this.pieceColors : this.colors;
    const picture = bakeStrike(rule.label, stars, rule.crown, colors);
    this.pictures.set(key, picture);
    return picture;
  }

  /** The pictures have their letters in the center of the screen. This moves them to the bottom left corner. */
  private moveToCorner(picture: StrikePicture): void {
    const bottom = this.starsY(picture) + picture.starRadius + 6;
    this.context.translate(
      MARGIN_LEFT - picture.left,
      Math.round(this.floorY - bottom)
    );
  }

  /** The center of the row of stars. */
  private starsY({ stars, bottom }: StrikePicture): number {
    return bottom + Math.round(STAR_DROP[stars] * CALLOUT_SIZE);
  }

  /** The cloud and the splashes behind the letters. */
  private drawSpray({ cloud, splashes }: StrikePicture, age: number): void {
    const { context } = this;
    const size = clamp(age / 7);
    if (cloud && size > 0) {
      stamp(context, cloud, 0, 0, 0.35 + (0.65 * Math.ceil(size * 4)) / 4);
    }
    const spread = clamp((age - 1) / 6);
    if (spread === 0) return;
    for (const { x, y, radius, color } of splashes) {
      const left = Math.floor(ART_W / 2 + (x - ART_W / 2) * spread - radius);
      const top = Math.floor(80 + (y - 80) * spread - radius);
      const short = Math.max(1, radius * 2 - 2);
      context.fillStyle = color;
      // Two boxes give a dot without corners.
      context.fillRect(left, top + 1, radius * 2, short);
      context.fillRect(left + 1, top, short, radius * 2);
    }
  }

  /** One star: the name from left to right, and then a line under it. */
  private drawTag(picture: StrikePicture, age: number): void {
    const { context, colors } = this;
    const { left, right } = picture;
    context.save();
    context.beginPath();
    context.rect(0, 0, left + (right - left + 4) * clamp(age / 8), ART_H);
    context.clip();
    for (const { canvas, x, y } of picture.letters) {
      context.drawImage(canvas, x, y);
    }
    context.restore();
    const share = clamp((age - 6) / 5);
    this.drawUnderline(picture, share, colors.ink, 2);
    this.drawUnderline(picture, share, colors.main, 0);
  }

  private drawUnderline(
    { left, right, bottom }: StrikePicture,
    share: number,
    color: string,
    border: number
  ): void {
    const { context } = this;
    const start = left - 8;
    const length = right - left + 20;
    context.fillStyle = color;
    for (let i = 0; i < length * share; i++) {
      const along = i / length;
      const y = bottom + 4 - Math.sin(along * 3) * 4 - along * 4;
      const height = Math.round(2 + 3 * Math.sin(along * 3.1));
      context.fillRect(
        start + i - border,
        Math.round(y - border),
        1 + border * 2,
        height + border * 2
      );
    }
  }

  /** Two stars: the letters grow. Three stars: the letters fall on the wall. */
  private drawLetters(picture: StrikePicture, age: number): void {
    const { context, colors } = this;
    const { stars, letters, outline, drips, crown } = picture;
    const piece = stars === 3;
    const gap = piece ? 1.8 : 1;
    const duration = piece ? 5 : 6;
    const landed = letters.length * gap + duration;
    if (outline && age >= landed) context.drawImage(outline, 0, 0);
    for (let i = 0; i < letters.length; i++) {
      const progress = (age - i * gap) / duration;
      if (progress <= 0) continue;
      let scale = 1;
      if (progress < 1) {
        scale = piece ? 2.3 - 1.3 * progress : 0.3 + 0.95 * progress;
      } else if (progress < 1.5) scale = piece ? 0.92 : 1.14;
      const { canvas, x, y } = letters[i];
      stamp(context, canvas, x, y, scale);
    }
    if (age <= landed) return;
    for (const { x, y, length, width, delayTicks } of drips) {
      const run = Math.floor(length * clamp((age - landed - delayTicks) / 26));
      if (run <= 0) continue;
      context.fillStyle = colors.ink;
      context.fillRect(x - 1, y, width + 2, run + 2);
      context.fillStyle = piece ? colors.cool : colors.main;
      context.fillRect(x, y - 1, width, run + 1);
    }
    if (crown && age > landed + 2) {
      const fall = 1 - clamp((age - landed - 2) / 5);
      const y = picture.top - CROWN_H * 0.75;
      stamp(context, crown, picture.left - CROWN_W / 3, y - fall * 30, 1);
    }
    if (piece) this.drawGleam(picture, (age - landed - 8) / 14);
  }

  /** Two light stripes go over the paint. `share` is 0..1 while they are visible. */
  private drawGleam(
    { left, right, bottom }: StrikePicture,
    share: number
  ): void {
    if (share <= 0 || share >= 1) return;
    const { context } = this;
    const x = left + (right - left + 60) * share;
    context.globalCompositeOperation = "source-atop";
    context.fillStyle = this.colors.paper;
    for (let y = 0; y < bottom - 4; y++) {
      const start = Math.floor(x - y * 0.4);
      context.fillRect(start, y, 9, 1);
      context.fillRect(start + 13, y, 3, 1);
    }
    context.globalCompositeOperation = "source-over";
  }

  private drawStars(picture: StrikePicture, age: number): void {
    const { context } = this;
    const { stars, starOn, starOff, starRadius } = picture;
    if (age < STAR_START[stars]) return;
    const step = starRadius * 2 + STAR_GAP[stars];
    const half = starOn.width / 2;
    const centerY = this.starsY(picture);
    for (let i = 0; i < 3; i++) {
      const x = Math.floor(ART_W / 2 + (i - 1) * step - half);
      const y = Math.floor(centerY - half + (i === 1 ? 3 : 0));
      context.drawImage(starOff, x, y);
      const progress = (age - STAR_START[stars] - i * 5) / 4;
      if (i >= stars || progress <= 0) continue;
      stamp(context, starOn, x, y, 2.4 - 1.4 * clamp(progress));
    }
  }

  /** Removes the paint pixel by pixel, so that no pixel is half transparent. */
  private drawDissolve(share: number): void {
    const { context, dissolve } = this;
    const level = Math.min(15, Math.floor(share * 16));
    context.globalCompositeOperation = "destination-out";
    context.fillStyle = dissolve[level];
    context.fillRect(0, 0, ART_W, ART_H);
    context.globalCompositeOperation = "source-over";
  }

  /** The same size as the canvas of the renderer. */
  private readonly resize = (): void => {
    const dpr = window.devicePixelRatio;
    const { clientWidth, clientHeight } = this.container;
    const scale = integerScale(clientWidth * dpr, clientHeight * dpr);
    this.canvas.style.width = `${(ART_W * scale) / dpr}px`;
    this.canvas.style.height = `${(ART_H * scale) / dpr}px`;
    // The arrows are at the bottom of the screen, and the canvas has a border below it.
    const below = (clientHeight - (ART_H * scale) / dpr) / 2;
    const covered = window.matchMedia(TOUCH_QUERY).matches
      ? Math.max(0, ARROWS_HEIGHT - below)
      : HUD_HEIGHT;
    this.floorY = ART_H - (covered * dpr) / scale;
  };
}
