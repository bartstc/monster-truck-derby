import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { runBotMatch, runScriptedMatch } from "@/test-lib/determinism";
import {
  BOT_MATCH,
  BOT_MATCH_HASH,
  GOLDEN_HASH,
} from "@/test-lib/determinism-hashes";

import { type TruckState } from "./types";

const MATCH = { seed: 123, ticks: 600 };

const md5 = (bytes: Uint8Array): string =>
  createHash("md5").update(bytes).digest("hex");

describe("determinism", () => {
  it("gives the golden hash after 600 ticks", async () => {
    expect(md5(await runScriptedMatch(MATCH))).toBe(GOLDEN_HASH);
  });

  it("gives the hash of the bot match with all powers", async () => {
    const { material } = await runBotMatch(BOT_MATCH.seed, BOT_MATCH.ticks);

    expect(md5(material)).toBe(BOT_MATCH_HASH);
  });

  it("gives the same hash for a second match", async () => {
    const first = md5(await runScriptedMatch(MATCH));

    expect(md5(await runScriptedMatch(MATCH))).toBe(first);
  });

  it("uses each mechanic in the scripted match", async () => {
    const mechanics: Record<string, (truck: TruckState) => boolean> = {
      jump: ({ pos, wheels }) =>
        pos.y > 3 && wheels.every(({ contact }) => !contact),
      boost: ({ boostActive }) => boostActive,
      brake: ({ brakeLights }) => brakeLights,
      reverse: ({ speed }) => speed < -2,
      flip: ({ selfRightPhase }) => selfRightPhase === "righting",
    };
    const seen = new Set<string>();

    await runScriptedMatch({
      ...MATCH,
      onTick: ({ trucks: [truck] }) => {
        for (const [name, occurs] of Object.entries(mechanics)) {
          if (occurs(truck)) seen.add(name);
        }
      },
    });

    expect([...seen].sort()).toEqual(Object.keys(mechanics).sort());
  });
});
