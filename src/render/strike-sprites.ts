import { ART_H, ART_W } from "./art-resolution";

/** The number of stars of a strike. It selects the kind of graffiti: a tag, a throw-up or a piece. */
export type Stars = 1 | 2 | 3;

/** The font families of the levels. */
const STRIKE_FONTS: Record<Stars, { family: string; url: string }> = {
  1: {
    family: "Strike Tag",
    url: "/assets/fonts/sedgwick-ave-display/sedgwick-ave-display.woff2",
  },
  2: { family: "Strike Throw", url: "/assets/fonts/chango/chango.woff2" },
  3: { family: "Strike Piece", url: "/assets/fonts/bangers/bangers.woff2" },
};

/** The caller loads the font and adds it to the document. */
export const createStrikeFont = (stars: Stars): FontFace => {
  const { family, url } = STRIKE_FONTS[stars];
  return new FontFace(
    family,
    `url(${import.meta.env.BASE_URL}${url.slice(1)})`
  );
};

/** The letters when a font file does not load. */
const FALLBACK_FONT = "Impact, sans-serif";

/** The colors of the paint. All come from the ramps of the arena palette. */
export interface PaintColors {
  ink: string;
  paper: string;
  /** The hot main color. */
  main: string;
  /** The bright color of the stars and the crown. */
  bright: string;
  /** The cool color of the outline of a piece. */
  cool: string;
  /** The deep color of the cloud and the block shadow. */
  deep: string;
  /** A star without paint. */
  off: string;
}

export interface Letter {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
}

interface Drip {
  x: number;
  y: number;
  length: number;
  width: number;
  delayTicks: number;
}

interface Splash {
  x: number;
  y: number;
  radius: number;
  color: string;
}

/** All the pictures of one callout. The animation only moves them. */
export interface StrikePicture {
  stars: Stars;
  letters: Letter[];
  outline: HTMLCanvasElement | null;
  cloud: HTMLCanvasElement | null;
  crown: HTMLCanvasElement | null;
  drips: Drip[];
  splashes: Splash[];
  starOn: HTMLCanvasElement;
  starOff: HTMLCanvasElement;
  starRadius: number;
  /** The box of the letters. */
  left: number;
  right: number;
  bottom: number;
  top: number;
}

/** One value for each pixel: 1 has paint. AIDEV-NOTE: All layers are masks, so no soft pixel reaches the screen. */
type Mask = Uint8Array;
type Color = string | ((x: number, y: number) => string);
type Draw = (context: CanvasRenderingContext2D) => void;

/** The order of the pixels in a 4×4 dither. */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/**
 * The size of the callouts against the spec, which fills the center of the screen.
 * AIDEV-NOTE: The shapes are baked at this size. To scale a finished picture would break its pixels.
 */
export const CALLOUT_SIZE = 0.7;
const LAYOUT = {
  1: { size: 54, maxWidth: 250, widthScale: 1, tilt: 0, splashes: 6, star: 10 },
  2: {
    size: 54,
    maxWidth: 330,
    widthScale: 0.9,
    tilt: 0.2,
    splashes: 16,
    star: 13,
  },
  3: {
    size: 92,
    maxWidth: 370,
    widthScale: 1.04,
    tilt: 0.16,
    splashes: 44,
    star: 16,
  },
};
/** The font size of a piece with two lines. */
const TWO_LINE_SIZE = 64;
export const CROWN_W = Math.round(64 * CALLOUT_SIZE);
export const CROWN_H = Math.round(48 * CALLOUT_SIZE);
const CROWN_POINTS = [
  [14, 34],
  [9, 13],
  [22, 23],
  [31, 6],
  [40, 23],
  [53, 13],
  [48, 34],
];

const createContext = (
  width: number,
  height: number
): CanvasRenderingContext2D => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("The browser has no 2D canvas");
  return context;
};

const threshold = (x: number, y: number): number =>
  (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

const maskOf = (width: number, height: number, draw: Draw): Mask => {
  const context = createContext(width, height);
  draw(context);
  const { data } = context.getImageData(0, 0, width, height);
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] > 115 ? 1 : 0;
  return mask;
};

/** Makes the shape larger by `radius` in each direction. */
const grow = (mask: Mask, width: number, radius: number): Mask => {
  const height = mask.length / width;
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const x = i % width;
    const y = (i - x) / width;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy > radius * radius + 1) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        out[ny * width + nx] = 1;
      }
    }
  }
  return out;
};

/** The block shadow: the shape and its copies to the lower right. */
const sweep = (mask: Mask, width: number, depth: number): Mask => {
  const out = mask.slice();
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const x = i % width;
    for (let d = 1; d <= depth && x + d < width; d++) {
      const to = i + d * (width + 1);
      if (to < out.length) out[to] = 1;
    }
  }
  return out;
};

/** The pixels of the shape that have no neighbor at (`dx`, `dy`). It is a line along one side. */
const edge = (mask: Mask, width: number, dx: number, dy: number): Mask =>
  mask.map((value, i) => {
    const x = (i % width) + dx;
    const y = Math.floor(i / width) + dy;
    const inside = x >= 0 && y >= 0 && x < width && y < mask.length / width;
    return value && !(inside && mask[y * width + x]) ? 1 : 0;
  });

/** Collects the layers of one picture. */
const createPainter = (width: number, height: number) => {
  const context = createContext(width, height);
  const image = context.createImageData(width, height);
  const fill = (mask: Mask, color: Color): void => {
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue;
      const hex =
        typeof color === "string"
          ? color
          : color(i % width, Math.floor(i / width));
      const rgb = parseInt(hex.slice(1), 16);
      image.data[i * 4] = rgb >> 16;
      image.data[i * 4 + 1] = (rgb >> 8) & 255;
      image.data[i * 4 + 2] = rgb & 255;
      image.data[i * 4 + 3] = 255;
    }
  };
  const finish = (): HTMLCanvasElement => {
    context.putImageData(image, 0, 0);
    return context.canvas;
  };
  return { fill, finish };
};

/** A letter, a star or a crown in the style of the level. `top` and `bottom` are the ends of the color fade. */
const paintShape = (
  mask: Mask,
  width: number,
  stars: Stars,
  colors: PaintColors,
  top: number,
  bottom: number
): HTMLCanvasElement => {
  const { ink, paper, main, bright, deep } = colors;
  const { fill, finish } = createPainter(width, mask.length / width);
  const fat = grow(mask, width, 2);
  if (stars === 1) {
    fill(fat, ink);
    fill(mask, paper);
    return finish();
  }
  if (stars === 2) {
    fill(sweep(fat, width, 3), ink);
    fill(mask, main);
    const inner = edge(mask, width, 1, 1);
    const shine = edge(mask, width, -2, -2);
    fill(
      shine.map((value, i) => (value && !inner[i] ? 1 : 0)),
      paper
    );
    return finish();
  }
  fill(sweep(fat, width, 6), ink);
  fill(sweep(mask, width, 5), deep);
  fill(fat, ink);
  fill(mask, (x, y) => {
    const share = (y - top) / (bottom - top);
    const limit = threshold(x, y);
    if (share < 0.5) return share * 2 > limit + 0.25 ? bright : paper;
    return (share - 0.5) * 2.2 > limit ? main : bright;
  });
  fill(edge(mask, width, 2, 2), main);
  fill(edge(mask, width, -1, -1), paper);
  return finish();
};

const drawStar =
  (center: number, radius: number): Draw =>
  (context) => {
    context.beginPath();
    for (let i = 0; i < 10; i++) {
      const length = i % 2 ? radius * 0.46 : radius;
      const angle = -0.12 + (i * Math.PI) / 5 - Math.PI / 2;
      context.lineTo(
        center + Math.cos(angle) * length,
        center + Math.sin(angle) * length
      );
    }
    context.closePath();
    context.fill();
  };

const bakeCrown = (colors: PaintColors): HTMLCanvasElement => {
  const mask = maskOf(CROWN_W, CROWN_H, (context) => {
    context.beginPath();
    for (const [x, y] of CROWN_POINTS) {
      context.lineTo(x * CALLOUT_SIZE, y * CALLOUT_SIZE);
    }
    context.fill();
  });
  const gold = { ...colors, main: colors.bright };
  return paintShape(mask, CROWN_W, 2, gold, 0, CROWN_H);
};

const bakeStars = (stars: Stars, colors: PaintColors) => {
  const starRadius = Math.round(LAYOUT[stars].star * CALLOUT_SIZE);
  const size = starRadius * 3 + 12;
  const center = size / 2;
  const mask = maskOf(size, size, drawStar(center, starRadius));
  const starOn = paintShape(
    mask,
    size,
    stars,
    stars === 2 ? { ...colors, main: colors.bright } : colors,
    center - starRadius,
    center + starRadius
  );
  const small = maskOf(size, size, drawStar(center, starRadius * 0.8));
  const off = createPainter(size, size);
  off.fill(grow(small, size, 1), colors.ink);
  off.fill(small, colors.off);
  return { starOn, starOff: off.finish(), starRadius };
};

/** The lowest painted pixel of a column, or -1. */
const lowestPixel = (mask: Mask, size: number, x: number): number => {
  for (let y = size - 1; y >= 0; y--) if (mask[y * size + x]) return y;
  return -1;
};

/**
 * Paints all the pictures of a callout. The fonts must be ready. `oneLine` puts all words in one line of this size, in art
 * pixels.
 * AIDEV-NOTE: It reads many pixels and can take longer than a frame, so `StrikePaint` does it in the countdown.
 */
export const bakeStrike = (
  label: string,
  stars: Stars,
  crown: boolean,
  colors: PaintColors,
  oneLine?: { size: number; maxWidth: number }
): StrikePicture => {
  const { family } = STRIKE_FONTS[stars];
  const { widthScale, tilt } = LAYOUT[stars];
  const maxWidth = oneLine?.maxWidth ?? LAYOUT[stars].maxWidth * CALLOUT_SIZE;
  const text = stars === 1 ? label : label.toUpperCase();
  const twoLines =
    !oneLine && stars === 3 && label.length > 8 && label.includes(" ");
  const lines = twoLines ? text.split(" ") : [text];

  const ruler = createContext(1, 1);
  const widthsOf = (line: string, fontSize: number): number[] => {
    ruler.font = `${fontSize}px "${family}", ${FALLBACK_FONT}`;
    return [...line].map((char) =>
      char === " " ? fontSize * 0.3 : ruler.measureText(char).width * widthScale
    );
  };
  const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);
  const fullSize = twoLines ? TWO_LINE_SIZE : LAYOUT[stars].size;
  let size = oneLine?.size ?? Math.round(fullSize * CALLOUT_SIZE);
  const widest = Math.max(...lines.map((line) => sum(widthsOf(line, size))));
  if (widest > maxWidth) size = Math.floor((size * maxWidth) / widest);

  const lineGap = size * 0.86;
  const centerY = stars === 3 ? (twoLines ? 56 : 72) : 80;
  const middleY = centerY + ((lines.length - 1) * lineGap) / 2;
  const box = Math.ceil(size * 1.9);
  const letters: Letter[] = [];
  const letterMasks: Mask[] = [];
  lines.forEach((line, row) => {
    const widths = widthsOf(line, size);
    const shift = twoLines ? (row === 0 ? -22 : 22) * CALLOUT_SIZE : 0;
    let x = ART_W / 2 - sum(widths) / 2 + shift;
    [...line].forEach((char, i) => {
      const width = widths[i];
      const center = x + width / 2;
      x += width;
      if (char === " ") return;
      const last = line.length - 1;
      // -1..1 along the line. The letters of a piece make an arc.
      const along = (i - last / 2) / Math.max(1, line.length / 2);
      const arc = stars === 3 ? (1 - along * along) * size * 0.1 : 0;
      const step = stars === 1 ? 0 : (i % 2 ? 1 : -1) * size * 0.045;
      const angle = stars === 1 ? -0.05 : (Math.random() - 0.5) * tilt;
      const big = stars === 3 && line.length > 3 && (i === 0 || i === last);
      const mask = maskOf(box, box, (context) => {
        context.font = `${Math.round(size * (big ? 1.12 : 1))}px "${family}", ${FALLBACK_FONT}`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.translate(box / 2, box / 2);
        context.rotate(angle);
        if (stars === 3) context.transform(1, 0, -0.12, 1, 0, 0);
        context.fillText(char, 0, 0);
      });
      letterMasks.push(mask);
      letters.push({
        canvas: paintShape(
          mask,
          box,
          stars,
          colors,
          box / 2 - size * 0.4,
          box / 2 + size * 0.4
        ),
        x: Math.round(center - box / 2),
        y: Math.round(centerY + row * lineGap + step - arc - box / 2),
      });
    });
  });

  const all = maskOf(ART_W, ART_H, (context) => {
    for (const { canvas, x, y } of letters) context.drawImage(canvas, x, y);
  });
  let left = ART_W;
  let right = 0;
  let bottom = 0;
  all.forEach((value, i) => {
    if (!value) return;
    left = Math.min(left, i % ART_W);
    right = Math.max(right, i % ART_W);
    bottom = Math.floor(i / ART_W);
  });

  let outline: HTMLCanvasElement | null = null;
  if (stars > 1) {
    const painter = createPainter(ART_W, ART_H);
    const line = grow(all, ART_W, stars);
    if (stars === 3) painter.fill(grow(line, ART_W, 1), colors.ink);
    painter.fill(line, stars === 3 ? colors.cool : colors.paper);
    outline = painter.finish();
  }

  let cloud: HTMLCanvasElement | null = null;
  if (stars === 3) {
    const puffs = Array.from({ length: 13 }, (_, i) => ({
      x: left + ((right - left) * (i + 0.5)) / 13,
      y: middleY + (Math.random() - 0.5) * 54 * CALLOUT_SIZE,
      radius: (34 + Math.random() * 22) * CALLOUT_SIZE,
    }));
    const painter = createPainter(ART_W, ART_H);
    painter.fill(
      all.map((_, i) => {
        const x = i % ART_W;
        const y = Math.floor(i / ART_W);
        let density = 0;
        for (const puff of puffs) {
          const distance = Math.hypot(x - puff.x, y - puff.y);
          density = Math.max(density, 1 - distance / puff.radius);
        }
        return density * 2.6 > threshold(x, y) ? 1 : 0;
      }),
      colors.deep
    );
    cloud = painter.finish();
  }

  const drips: Drip[] = [];
  const dripCount = [0, 0, 4, 9][stars];
  for (let i = 0; i < dripCount; i++) {
    const index = Math.floor(Math.random() * letters.length);
    const x = Math.floor(box * (0.35 + Math.random() * 0.3));
    const y = lowestPixel(letterMasks[index], box, x);
    if (y < 0) continue;
    drips.push({
      x: letters[index].x + x,
      y: letters[index].y + y - 1,
      length: Math.floor(
        (5 + Math.random() * (stars === 3 ? 24 : 12)) * CALLOUT_SIZE
      ),
      width: Math.random() > 0.5 ? 3 : 2,
      delayTicks: Math.random() * 10,
    });
  }

  const { main, bright, cool } = colors;
  const splashes = Array.from({ length: LAYOUT[stars].splashes }, (_, i) => {
    const angle = Math.random() * Math.PI * 2;
    const distance = 0.5 + Math.random() * 0.75;
    return {
      x: ART_W / 2 + Math.cos(angle) * (right - left) * 0.56 * distance,
      y: middleY + Math.sin(angle) * 62 * CALLOUT_SIZE * distance,
      radius: Math.floor(1 + Math.random() * Math.random() * 4),
      color: [main, bright, cool][i % 3],
    };
  });

  return {
    stars,
    letters,
    outline,
    cloud,
    crown: crown ? bakeCrown(colors) : null,
    drips,
    splashes,
    ...bakeStars(stars, colors),
    left,
    right,
    bottom,
    top: centerY - size * 0.5,
  };
};
