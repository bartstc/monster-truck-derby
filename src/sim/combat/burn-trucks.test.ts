import { describe, expect, it } from "vitest";

import { createDrive, hold, seconds } from "@/test-lib/run-sim";

describe("burnTrucks", () => {
  it("burns a truck with low HP until its elimination", async () => {
    const sim = await createDrive();
    const [truck] = sim.curr.trucks;
    truck.hp = 6;

    hold(sim, seconds(1));
    expect(truck.hp).toBeCloseTo(1, 0);
    hold(sim, seconds(1));

    expect(truck.hp).toBe(0);
    sim.dispose();
  });

  it("does not burn a truck above the limit", async () => {
    const sim = await createDrive();
    const [truck] = sim.curr.trucks;
    truck.hp = truck.maxHp * 0.11;

    hold(sim, seconds(1));

    expect(truck.hp).toBe(truck.maxHp * 0.11);
    sim.dispose();
  });
});
