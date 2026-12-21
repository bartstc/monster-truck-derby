import { createHash } from "node:crypto";

import { expect, test } from "@playwright/test";

import {
  BOT_MATCH,
  BOT_MATCH_HASH,
  GOLDEN_HASH,
} from "../src/test-lib/determinism-hashes";

// AIDEV-NOTE: The page imports the real sim from the dev server. The hash runs in the browser, and MD5 runs here.
const SIM_MODULE = "/src/test-lib/determinism.ts";

/** The part of `src/test-lib/determinism.ts` that the page calls. The import in the page has no type. */
interface SimModule {
  runScriptedMatch(options: {
    seed: number;
    ticks: number;
  }): Promise<Uint8Array>;
  runBotMatch(seed: number, ticks: number): Promise<{ material: Uint8Array }>;
}

const md5 = (bytes: number[]): string =>
  createHash("md5").update(Uint8Array.from(bytes)).digest("hex");

test("the golden hash is the same as in Node", async ({ page }) => {
  await page.goto("/");

  const bytes = await page.evaluate(async (module): Promise<number[]> => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- a dynamic import in the page has no type
    const { runScriptedMatch }: SimModule = await import(
      /* @vite-ignore */ module
    );
    return Array.from(await runScriptedMatch({ seed: 123, ticks: 600 }));
  }, SIM_MODULE);

  expect(md5(bytes)).toBe(GOLDEN_HASH);
});

test("a match of 8 bots with all powers gives the same hash as in Node", async ({
  page,
}) => {
  await page.goto("/");

  const bytes = await page.evaluate(
    async ({ module, seed, ticks }): Promise<number[]> => {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- a dynamic import in the page has no type
      const { runBotMatch }: SimModule = await import(
        /* @vite-ignore */ module
      );
      const { material } = await runBotMatch(seed, ticks);
      return Array.from(material);
    },
    { module: SIM_MODULE, ...BOT_MATCH }
  );

  expect(md5(bytes)).toBe(BOT_MATCH_HASH);
});
