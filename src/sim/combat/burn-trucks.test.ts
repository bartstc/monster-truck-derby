import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import { createMatch, hold, seconds } from "@/test-lib/run-sim";

// The data has no fire damage now, by request of the dev. These tests keep the mechanic with their own value.
const BURNING = { ...combatData, fire: { hpShare: 0.1, damagePerSecond: 5 } };

describe("burnTrucks", () => {
  it("burns a truck with low HP until its elimination", async () => {
    const sim = await createMatch([{}], {}, BURNING);
    const [truck] = sim.curr.trucks;
    truck.hp = 6;

    hold(sim, seconds(1));
    expect(truck.hp).toBeCloseTo(1, 0);
    hold(sim, seconds(1));

    expect(truck.hp).toBe(0);
    sim.dispose();
  });

  it("does not burn a truck above the limit", async () => {
    const sim = await createMatch([{}], {}, BURNING);
    const [truck] = sim.curr.trucks;
    truck.hp = truck.maxHp * 0.11;

    hold(sim, seconds(1));

    expect(truck.hp).toBe(truck.maxHp * 0.11);
    sim.dispose();
  });
});
