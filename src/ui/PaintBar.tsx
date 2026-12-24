import { type SVGProps } from "react";

import styles from "./PaintBar.module.css";

/** One cell of the picture, in CSS pixels. All bars use the same grid. */
const CELL = 3;
const ICON = 7;
/** The first cell of the paint. The icon, its outline and a gap are before it. */
const START = ICON + 4;
/** The outline, and the block shadow on the right side and below. */
const BORDER = 1;
const SHADOW = 1;
/** The paint runs down from a bar with drips: the cell along the bar, and the length. */
const DRIPS = [
  [7, 2],
  [8, 3],
  [26, 2],
  [43, 3],
  [44, 1],
  [66, 2],
];
const DRIP_ROOM = 3;

interface PaintBarProps extends SVGProps<SVGSVGElement> {
  label: string;
  value: number;
  max: number;
  /** The painted part, 0..1. */
  share: number;
  /** In cells. */
  length: number;
  thickness: number;
  /** 7×7 cells, `1` has paint. */
  icon: readonly string[];
  drips?: boolean;
}

/**
 * A slanted bar in the style of the graffiti callouts: a thick outline, a block shadow and flat paint in three tones.
 * The class of the caller sets the paint with `--light`, `--main` and `--dark`.
 */
export const PaintBar = ({
  label,
  value,
  max,
  share,
  length,
  thickness,
  icon,
  drips = false,
  ...rest
}: PaintBarProps) => {
  const painted = Math.round(Math.max(0, Math.min(1, share)) * length);
  const slant = Math.floor((thickness + 1) / 2);
  const rows = Array.from({ length: thickness }, (_, y) => y);
  /** The outline has one more row at each end. */
  const outline = [-1, ...rows, thickness];
  const startOf = (y: number) => START + Math.floor((thickness - y) / 2);
  const width = START + length + slant + BORDER + SHADOW;
  const height =
    Math.max(ICON, thickness) + BORDER * 2 + (drips ? DRIP_ROOM : SHADOW);
  const top = BORDER + Math.floor((Math.max(ICON, thickness) - thickness) / 2);
  const iconTop = Math.floor((Math.max(ICON, thickness) - ICON) / 2);
  const toneOf = (y: number) => {
    if (y === 0) return styles.light;
    return y === thickness - 1 ? styles.dark : styles.main;
  };
  const iconCells = icon.flatMap((row, y) =>
    [...row].flatMap((bit, x) => (bit === "1" ? [{ x, y }] : []))
  );

  return (
    <svg
      {...rest}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      width={width * CELL}
      height={height * CELL}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
    >
      {[styles.shadow, styles.ink].map((tone, layer) =>
        outline.map((y) => (
          <rect
            key={`${layer}-${y}`}
            className={tone}
            x={startOf(y) - BORDER + (layer === 0 ? SHADOW : 0)}
            y={top + y + (layer === 0 ? SHADOW : 0)}
            width={length + BORDER * 2}
            height={1}
          />
        ))
      )}
      {rows.map((y) => {
        // Each second row is one cell longer, so the end looks sprayed.
        const rough = painted > 0 && painted < length && y % 2 === 0 ? 1 : 0;
        return (
          <g key={y}>
            <rect
              className={styles.track}
              x={startOf(y)}
              y={top + y}
              width={length}
              height={1}
            />
            <rect
              className={toneOf(y)}
              x={startOf(y)}
              y={top + y}
              width={painted + rough}
              height={1}
            />
          </g>
        );
      })}
      {drips &&
        DRIPS.filter(([x]) => x < painted).map(([x, size]) => (
          <rect
            key={x}
            className={styles.dark}
            x={START + x}
            y={top + thickness}
            width={1}
            height={size}
          />
        ))}
      {iconCells.map(({ x, y }) => (
        <rect
          key={`outline-${x}-${y}`}
          className={styles.ink}
          x={x}
          y={iconTop + y}
          width={3}
          height={3}
        />
      ))}
      {iconCells.map(({ x, y }) => (
        <rect
          key={`${x}-${y}`}
          className={y < 2 ? styles.light : styles.main}
          x={x + BORDER}
          y={iconTop + y + BORDER}
          width={1}
          height={1}
        />
      ))}
    </svg>
  );
};
