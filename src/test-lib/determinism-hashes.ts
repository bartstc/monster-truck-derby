// This file has only constants, so that Playwright can import it in Node without the sim.
// AIDEV-NOTE: Change these values only with the approval of the dev. Each change of the sim, of Rapier or of the
// driving values in src/data/ changes them. Node (`determinism.test.ts`) and the browsers (`e2e/determinism.spec.ts`) both check them.
export const GOLDEN_HASH = "ab756d9f8b6aa53b3638760b8305a3a5";
/** The MD5 of `runBotMatch(BOT_MATCH.seed, BOT_MATCH.ticks).material`: 8 bots, all types and powers. */
export const BOT_MATCH_HASH = "e373085aca5df6d7e058ce881cce3e0d";
export const BOT_MATCH = { seed: 7, ticks: 1800 };
