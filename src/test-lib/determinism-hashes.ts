// This file has only constants, so that Playwright can import it in Node without the sim.
// AIDEV-NOTE: Change these values only with the approval of the dev. Each change of the sim, of Rapier or of the
// driving values in src/data/ changes them. Node (`determinism.test.ts`) and the browsers (`e2e/determinism.spec.ts`) both check them.
export const GOLDEN_HASH = "691e17aab68bb9e8b82353ea4cd56129";
/** The MD5 of `runBotMatch(BOT_MATCH.seed, BOT_MATCH.ticks).material`: 8 bots, all types and powers. */
export const BOT_MATCH_HASH = "a0951a46baf13dce186d837a909480cb";
export const BOT_MATCH = { seed: 7, ticks: 1800 };
