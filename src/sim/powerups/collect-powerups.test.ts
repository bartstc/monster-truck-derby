import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import { createCommand, createMatch, seconds } from "@/test-lib/run-sim";

import { type Sim } from "../sim";
import { type PowerupKind, type SimEvent } from "../types";

const PAD = { pads: [{ x: 0, z: 0 }] };
const { powerups } = combatData;

/** One truck on the pad, and one far away. */
const onPad = (kind: PowerupKind): Promise<Sim> =>
  createMatch([{}, { x: 30 }], PAD).then((sim) => {
    sim.curr.pads[0].kind = kind;
    return sim;
  });

const pickups = (sim: Sim): Extract<SimEvent, { t: "pickup" }>[] =>
  sim.events.filter(
    (e): e is Extract<SimEvent, { t: "pickup" }> => e.t === "pickup"
  );

describe("collectPowerups", () => {
  it("gives the powerup to the truck on the pad, and the pad is full again after the respawn time", async () => {
    const sim = await onPad("boost");
    sim.curr.trucks[0].boostMeter = 0;

    sim.step([]);
    expect(pickups(sim)).toEqual([{ t: "pickup", e: 1, kind: "boost" }]);
    expect(sim.curr.trucks[0].boostMeter).toBe(1);

    let again = 0;
    for (let i = 1; i <= seconds(powerups.respawnSeconds) + 1; i++) {
      sim.step([]);
      if (pickups(sim).length > 0 && again === 0) again = i;
    }
    sim.dispose();
    expect(again).toBe(seconds(powerups.respawnSeconds));
  });

  it("repairs up to the maximum HP", async () => {
    const sim = await onPad("repair");
    const truck = sim.curr.trucks[0];
    truck.hp = truck.maxHp - 10;

    sim.step([]);
    sim.dispose();
    expect(truck.hp).toBe(truck.maxHp);
  });

  it("gives a shield that halves the damage of a hit", async () => {
    const damageOf = async (shield: boolean): Promise<number> => {
      const sim = await createMatch([{}, { z: 12, yawRad: Math.PI / 2 }]);
      const defender = sim.curr.trucks[1];
      if (shield) defender.shieldTicks = seconds(10);
      const start = defender.hp;
      const commands = [createCommand({ throttle: 1 })];
      for (let i = 0; i < seconds(5) && defender.hp === start; i++) {
        sim.step(commands);
      }
      sim.dispose();
      return start - defender.hp;
    };

    const normal = await damageOf(false);

    expect(normal).toBeGreaterThan(0);
    expect(await damageOf(true)).toBeCloseTo(
      normal * powerups.shieldDamageShare
    );
  });

  it("ends the shield after its time", async () => {
    const sim = await onPad("shield");

    sim.step([]);
    expect(sim.curr.trucks[0].shieldTicks).toBe(
      seconds(powerups.shieldSeconds)
    );
    for (let i = 0; i < seconds(powerups.shieldSeconds); i++) sim.step([]);
    sim.dispose();
    expect(sim.curr.trucks[0].shieldTicks).toBe(0);
  });
});
