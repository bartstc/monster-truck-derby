export interface RngState {
  seed: number;
}

/**
 * mulberry32. Returns a number in [0, 1) and advances `state`.
 * The state is part of the sim state, so a replay gives the same sequence.
 */
export const nextRandom = (state: RngState): number => {
  state.seed = (state.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(state.seed ^ (state.seed >>> 15), 1 | state.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
