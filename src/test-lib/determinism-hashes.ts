// This file has only constants, so that Playwright can import it in Node without the sim.
// AIDEV-NOTE: Change these values only with the approval of the dev. Each change of the sim, of Rapier or of the
// driving values in src/data/ changes them. Node (`determinism.test.ts`) and the browsers (`e2e/determinism.spec.ts`) both check them.
export const GOLDEN_HASH = "4de2ace8caea07e0d8a41ddfbb212aa5";
/** The MD5 of `runBotMatch(BOT_MATCH.seed, BOT_MATCH.ticks).material`: 8 bots, all types and powers. */
export const BOT_MATCH_HASH = "e0736a23c318f9143dcc297cefbab6e6";
export const BOT_MATCH = { seed: 7, ticks: 1800 };
