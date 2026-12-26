import { type CSSProperties } from "react";

import pixelFont from "@/data/pixel-font.json";

/** Our own 5×7 font, drawn as squares, so that the text looks like the pixels of the scene. */
const GLYPHS: Record<string, string[]> = pixelFont;

const WIDTH = 5;
const HEIGHT = 7;
/** The space between two letters, in font pixels. */
const GAP = 1;

interface PixelTextProps {
  text: string;
  /** The size of one font pixel, in CSS pixels. */
  scale: number;
  className?: string;
  style?: CSSProperties;
}

export const PixelText = ({
  text,
  scale,
  className,
  style,
}: PixelTextProps) => {
  const chars = [...text.toUpperCase()].filter((c) => c in GLYPHS);
  const width = Math.max(1, chars.length * (WIDTH + GAP) - GAP);

  return (
    <svg
      className={className}
      style={style}
      role="img"
      aria-label={text}
      width={width * scale}
      height={HEIGHT * scale}
      viewBox={`0 0 ${width} ${HEIGHT}`}
      shapeRendering="crispEdges"
    >
      {chars.flatMap((c, i) =>
        GLYPHS[c].flatMap((row, y) =>
          [...row].map((bit, x) =>
            bit === "1" ? (
              <rect
                key={`${i}-${x}-${y}`}
                x={i * (WIDTH + GAP) + x}
                y={y}
                width={1}
                height={1}
              />
            ) : null
          )
        )
      )}
    </svg>
  );
};
