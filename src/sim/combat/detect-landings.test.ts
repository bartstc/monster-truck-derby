import { describe, expect, it } from "vitest";

import { createDrive, seconds } from "@/test-lib/run-sim";

import { type SimEvent } from "../types";

const landings = async (y: number): Promise<SimEvent[]> => {
  const sim = await createDrive({ y });
  const found: SimEvent[] = [];
  for (let i = 0; i < seconds(4); i++) {
    sim.step([]);
    for (const event of sim.events) if (event.t === "landed") found.push(event);
  }
  sim.dispose();
  return found;
};

describe("detectLandings", () => {
  it("sends one event for a fall, with a higher speed for a higher fall", async () => {
    const low = await landings(4);
    const high = await landings(12);

    expect(high).toHaveLength(1);
    expect(high[0]).toMatchObject({ t: "landed", e: 1 });
    const speed = (events: SimEvent[]) =>
      events[0]?.t === "landed" ? events[0].fallSpeed : 0;
    expect(speed(high)).toBeGreaterThan(speed(low));
  });

  it("sends no event for a truck that stands", async () => {
    expect(await landings(1.4)).toHaveLength(0);
  });
});
