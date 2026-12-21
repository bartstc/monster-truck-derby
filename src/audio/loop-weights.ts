/**
 * The gain of each recorded loop for one engine speed. `loopRpms` must be in ascending order.
 * The two loops next to the rpm share the sound with an equal-power crossfade, so the volume has no dip in the middle.
 * Below the first loop and above the last loop, one loop plays alone. The result goes into `out`.
 */
export const loopWeights = (
  rpm: number,
  loopRpms: readonly number[],
  out: Float32Array
): void => {
  out.fill(0);
  const last = loopRpms.length - 1;
  if (last < 0) return;
  if (rpm <= loopRpms[0]) {
    out[0] = 1;
    return;
  }
  if (rpm >= loopRpms[last]) {
    out[last] = 1;
    return;
  }
  let upper = 1;
  while (loopRpms[upper] < rpm) upper++;
  const share =
    (rpm - loopRpms[upper - 1]) / (loopRpms[upper] - loopRpms[upper - 1]);
  out[upper - 1] = Math.cos((share * Math.PI) / 2);
  out[upper] = Math.sin((share * Math.PI) / 2);
};
