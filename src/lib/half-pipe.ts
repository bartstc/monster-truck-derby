/** The strips from the middle to the edge, on each side. */
const STRIPS = 5;

export interface PipeStrip {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The width of the bank outside each edge, in meters. */
export const PIPE_BANK = 2.6;

// AIDEV-NOTE: The sim and the renderer both use these strips. Only +, -, * and / are used (deterministic).
/** The cross-section of a half-pipe, a parabola. The strips go from one side to the other, with x0 < x1. */
export const halfPipeStrips = (width: number, height: number): PipeStrip[] =>
  Array.from({ length: STRIPS * 2 }, (_, i) => {
    const u0 = i / STRIPS - 1;
    const u1 = (i + 1) / STRIPS - 1;
    return {
      x0: (u0 * width) / 2,
      y0: height * u0 * u0,
      x1: (u1 * width) / 2,
      y1: height * u1 * u1,
    };
  });

// AIDEV-NOTE: Without the banks, a truck that goes over the edge hangs on it with its wheels in the air.
/** The banks from the two edges down to the floor. */
export const pipeBanks = (width: number, height: number): PipeStrip[] => {
  const edge = width / 2;
  const foot = edge + PIPE_BANK;
  return [
    { x0: -foot, y0: 0, x1: -edge, y1: height },
    { x0: edge, y0: height, x1: foot, y1: 0 },
  ];
};
