import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { playReplay, runBotMatch } from "@/test-lib/determinism";
import { seconds } from "@/test-lib/run-sim";

import { decodeReplay, encodeReplay } from "./replay";

const md5 = (bytes: Uint8Array): string =>
  createHash("md5").update(bytes).digest("hex");

describe("replay", () => {
  // Seed 4 has no winner after 2 minutes, and seed 2 has a winner (truck 6) after 108 s.
  it.each([4, 2])(
    "a match of up to 2 minutes has the same winner and the same final hash (seed %i)",
    async (seed) => {
      const live = await runBotMatch(seed, seconds(120));
      // The replay goes through its bytes, like a file.
      const replay = decodeReplay(encodeReplay(live.replay));

      const again = await playReplay(replay);

      expect(replay.ticks).toBeGreaterThan(seconds(30));
      expect(again.winner).toBe(live.winner);
      expect(md5(again.material)).toBe(md5(live.material));
    },
    120_000
  );
});
