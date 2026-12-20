import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { runScriptedMatch } from "@/test-lib/determinism";

import { type TruckState } from "./types";

const MATCH = { seed: 123, ticks: 600 };

// AIDEV-NOTE: Change this value only with the approval of the dev. Each change of the sim, of Rapier or of the
// driving values in src/data/ changes it.
const GOLDEN_HASH = "e54379774c3f1c22c5c359f1f06bcba4";

const md5 = (bytes: Uint8Array): string =>
  createHash("md5").update(bytes).digest("hex");

describe("determinism", () => {
  it("gives the golden hash after 600 ticks", async () => {
    expect(md5(await runScriptedMatch(MATCH))).toBe(GOLDEN_HASH);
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
