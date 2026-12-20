import { describe, expect, it } from "vitest";

import { createMatch } from "@/test-lib/run-sim";

import { winnerOf } from "./winner-of";

describe("winnerOf", () => {
  it("gives no winner while two trucks have HP", async () => {
    const sim = await createMatch([{ x: -10 }, { x: 10 }]);

    expect(winnerOf(sim.curr)).toBe(0);
    sim.dispose();
  });

  it("gives the last truck with HP", async () => {
    const sim = await createMatch([{ x: -10 }, { x: 10 }]);
    sim.curr.trucks[0].hp = 0;

    expect(winnerOf(sim.curr)).toBe(2);
    sim.dispose();
  });

  it("gives -1 when no truck has HP", async () => {
    const sim = await createMatch([{ x: -10 }, { x: 10 }]);
    for (const truck of sim.curr.trucks) truck.hp = 0;

    expect(winnerOf(sim.curr)).toBe(-1);
    sim.dispose();
  });
});
