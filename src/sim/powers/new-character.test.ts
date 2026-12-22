import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import thunderTruck from "@/data/trucks/thunder.json";
import { createCommand, createFlatArena, seconds } from "@/test-lib/run-sim";

import { Sim } from "../sim";

describe("A new character with an existing power", () => {
  it("needs only a new type id and a tuning file", async () => {
    const twin = { ...structuredClone(thunderTruck), massKg: 3000 };
    const sim = await Sim.create({
      seed: 1,
      arena: createFlatArena(),
      combat: combatData,
      trucks: [
        {
          type: "thunder-twin",
          tuning: twin,
          point: { x: 0, y: 1.4, z: 0, yawRad: 0 },
        },
        {
          type: "junkburner",
          tuning: structuredClone(thunderTruck),
          point: { x: 0, y: 1.4, z: 20, yawRad: 0 },
        },
      ],
    });
    let stunned = false;
    for (let i = 0; i < seconds(10) && !stunned; i++) {
      sim.step([
        createCommand({ entity: 1, throttle: 1, power: i === 0 }),
        createCommand({ entity: 2 }),
      ]);
      stunned = sim.curr.trucks[1].stunTicks > 0;
    }
    sim.dispose();
    expect(stunned).toBe(true);
  });
});
