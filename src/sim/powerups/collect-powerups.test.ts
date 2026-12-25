import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import { createCommand, createMatch, seconds } from "@/test-lib/run-sim";

import { type Sim } from "../sim";
import { type PowerupKind, type SimEvent } from "../types";

const { powerups } = combatData;

/** One truck on the pad, and one far away. */
const onPad = (kind: PowerupKind, y?: number): Promise<Sim> =>
  createMatch([{}, { x: 30 }], { pads: [{ kind, x: 0, z: 0, y }] });

const pickups = (sim: Sim): Extract<SimEvent, { t: "pickup" }>[] =>
  sim.events.filter(
    (e): e is Extract<SimEvent, { t: "pickup" }> => e.t === "pickup"
  );

describe("collectPowerups", () => {
  it("gives the powerup to the truck on the pad, and the pad is full again after the respawn time", async () => {
    const sim = await onPad("boost");

    sim.step([]);
    expect(pickups(sim)).toEqual([{ t: "pickup", e: 1, kind: "boost" }]);
    expect(sim.curr.trucks[0].speedTicks).toBe(seconds(powerups.speedSeconds));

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

  it("raises the top speed by the speed share, and ends after its time", async () => {
    const topOf = async (kind: PowerupKind): Promise<number> => {
      const sim = await onPad(kind);
      const command = [createCommand({ throttle: 1 })];
      let top = 0;
      for (let i = 0; i < seconds(powerups.speedSeconds); i++) {
        sim.step(command);
        top = Math.max(top, sim.curr.trucks[0].speed);
      }
      sim.step(command);
      expect(sim.curr.trucks[0].speedShare).toBe(0);
      sim.dispose();
      return top;
    };

    const ratio = (await topOf("boost")) / (await topOf("shield"));

    expect(ratio).toBeCloseTo(1 + powerups.speedShare, 1);
  });

  it("leaves a repair on the pad for a truck with full HP", async () => {
    const sim = await onPad("repair");

    sim.step([]);
    sim.dispose();

    expect(pickups(sim)).toEqual([]);
    expect(sim.curr.pads[0].respawnTicks).toBe(0);
  });

  it("gives a powerup in the air only to a truck at its height", async () => {
    const sim = await onPad("shield", 4.2);
    const truck = sim.curr.trucks[0];

    for (let i = 0; i < seconds(1); i++) sim.step([]);
    expect(truck.shieldTicks).toBe(0);

    sim.dispose();
    const high = await createMatch([{ y: 4.2 }], {
      pads: [{ kind: "shield", x: 0, z: 0, y: 4.2 }],
    });
    high.step([]);
    high.dispose();
    expect(high.curr.trucks[0].shieldTicks).toBeGreaterThan(0);
  });
});
