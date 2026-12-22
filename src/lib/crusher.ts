/** The timing and the heights of a crusher. Lengths are in meters, and each height is the lower side of the plate. */
export interface CrusherTuning {
  openSeconds: number;
  /** The plate drops by `warnDrop` at the end of the open time, as a warning. */
  warnSeconds: number;
  warnDrop: number;
  fallSeconds: number;
  closedSeconds: number;
  riseSeconds: number;
  openHeight: number;
  closedHeight: number;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export const crusherPeriod = (tuning: Readonly<CrusherTuning>): number =>
  tuning.openSeconds +
  tuning.fallSeconds +
  tuning.closedSeconds +
  tuning.riseSeconds;

// AIDEV-NOTE: The height is a function of the match time, so the plate needs no entry in `SimState`.
/** The height of the plate at a time of the match. The sim uses only the timing, the renderer draws the height. */
export const crusherHeight = (
  seconds: number,
  tuning: Readonly<CrusherTuning>
): number => {
  const { openHeight, closedHeight, openSeconds, fallSeconds } = tuning;
  const warned = openHeight - tuning.warnDrop;
  let t = seconds % crusherPeriod(tuning);
  if (t < openSeconds) {
    return t < openSeconds - tuning.warnSeconds ? openHeight : warned;
  }
  t -= openSeconds;
  if (t < fallSeconds) {
    const share = t / fallSeconds;
    return mix(warned, closedHeight, share * share);
  }
  t -= fallSeconds;
  if (t < tuning.closedSeconds) return closedHeight;
  t -= tuning.closedSeconds;
  return mix(closedHeight, openHeight, t / tuning.riseSeconds);
};
