import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import bunkerTruck from "@/data/trucks/bunker.json";
import junkburnerTruck from "@/data/trucks/junkburner.json";
import { createCommand, createFlatArena, seconds } from "@/test-lib/run-sim";

import { Sim } from "../sim";
import { type SimEvent, type TruckState } from "../types";

const { brace } = bunkerTruck;
const ACTIVE = seconds(brace.activeSeconds);
const TELEGRAPH = seconds(brace.telegraphSeconds);

/** Truck 1 is a Junkburner that drives into truck 2, a Bunker that stands. */
const createPair = (attacker: object = junkburnerTruck): Promise<Sim> =>
  Sim.create({
    seed: 1,
    arena: createFlatArena(),
    combat: combatData,
    trucks: [
      {
        type: "attacker",
        tuning: { ...structuredClone(junkburnerTruck), ...attacker },
        point: { x: 0, y: 1.4, z: 0, yawRad: 0 },
      },
      {
        type: "bunker",
        tuning: structuredClone(bunkerTruck),
        point: { x: 0, y: 1.4, z: 30, yawRad: Math.PI / 2 },
      },
    ],
  });

interface Ram {
  dmg: number;
  /** The HP that each truck lost in the tick of the hit. */
  lost: number[];
  events: SimEvent[];
}

/** Drives until the hit. `prepare` changes the states before each tick. */
const ram = async (
  prepare: (attacker: TruckState, bunker: TruckState) => void,
  attacker?: object
): Promise<Ram> => {
  const sim = await createPair(attacker);
  const { trucks } = sim.curr;
  for (let i = 0; i < seconds(6); i++) {
    prepare(trucks[0], trucks[1]);
    const before = trucks.map(({ hp }) => hp);
    sim.step([createCommand({ throttle: 1 })]);
    const hit = sim.events.find((event) => event.t === "hit");
    if (hit?.t !== "hit") continue;
    const result = {
      dmg: hit.dmg,
      lost: trucks.map(({ hp }, j) => before[j] - hp),
      events: [...sim.events],
    };
    sim.dispose();
    return result;
  }
  throw new Error("No hit");
};

const isBrace = (event: SimEvent): boolean =>
  event.t === "power" && event.power === "brace";

describe("Brace", () => {
  it("blocks 60% of a ram and gives 30% of the blocked part back", async () => {
    const open = await ram(() => undefined);
    const { dmg, lost, events } = await ram((_, bunker) => {
      bunker.powerTicks = 5;
    });

    expect(dmg).toBeCloseTo(open.dmg, 5);
    expect(lost[1]).toBeCloseTo(dmg * 0.4, 5);
    expect(lost[0] - open.lost[0]).toBeCloseTo(dmg * 0.6 * 0.3, 5);
    expect(events.filter(isBrace)).toHaveLength(1);
    // The reflected damage is not one more hit.
    const hits = (all: SimEvent[]) => all.filter(({ t }) => t === "hit").length;
    expect(hits(events)).toBe(hits(open.events));
  });

  it("does not block in the telegraph", async () => {
    const { dmg, lost, events } = await ram((_, bunker) => {
      bunker.powerTicks = ACTIVE + 5;
    });
    expect(lost[1]).toBeCloseTo(dmg, 5);
    expect(events.some(isBrace)).toBe(false);
  });

  it("uses only the stronger protection when the truck also has a shield", async () => {
    const { dmg, lost } = await ram((_, bunker) => {
      bunker.powerTicks = 5;
      bunker.shieldTicks = 5;
    });
    expect(lost[1]).toBeCloseTo(dmg * brace.damageShare, 5);
  });

  it("never eliminates the attacker", async () => {
    const { lost, events } = await ram((attacker, bunker) => {
      attacker.hp = 10;
      bunker.powerTicks = 5;
    });
    expect(lost[0]).toBeLessThan(10);
    expect(events.some(({ t }) => t === "eliminated")).toBe(false);
  });

  it("keeps the status of a blocked punch", async () => {
    const { ignite } = (await import("@/data/trucks/hades.json")).default;
    const sim = await createPair({ fullSend: undefined, ignite });
    const [attacker, bunker] = sim.curr.trucks;
    for (let i = 0; i < seconds(6) && bunker.fireTicks === 0; i++) {
      attacker.powerTicks = 5;
      bunker.powerTicks = 5;
      sim.step([createCommand({ throttle: 1 })]);
    }
    expect(bunker.fireTicks).toBeGreaterThan(0);
    sim.dispose();
  });

  it("does not block a crush", async () => {
    const drop = await Sim.create({
      seed: 1,
      arena: createFlatArena(),
      combat: combatData,
      trucks: [
        {
          type: "attacker",
          tuning: structuredClone(junkburnerTruck),
          point: { x: 0, y: 9, z: 0, yawRad: 0 },
        },
        {
          type: "bunker",
          tuning: structuredClone(bunkerTruck),
          point: { x: 0, y: 1.4, z: 0, yawRad: 0 },
        },
      ],
    });
    const target = drop.curr.trucks[1];
    let crushed = false;
    for (let i = 0; i < seconds(3) && !crushed; i++) {
      target.powerTicks = 5;
      const { hp } = target;
      drop.step([]);
      for (const event of drop.events) {
        if (event.t !== "hit" || !event.crush) continue;
        crushed = true;
        expect(hp - target.hp).toBeCloseTo(event.dmg, 5);
      }
      expect(drop.events.some(isBrace)).toBe(false);
    }
    expect(crushed).toBe(true);
    drop.dispose();
  });

  it("gives the full cooldown after the active time", async () => {
    const sim = await createPair();
    const bunker = sim.curr.trucks[1];
    sim.step([createCommand({ entity: 2, power: true })]);
    for (let i = 1; i < TELEGRAPH + ACTIVE; i++) sim.step([]);
    expect(bunker.powerTicks).toBe(0);
    expect(bunker.powerCooldownTicks).toBe(seconds(brace.cooldownSeconds));
    sim.dispose();
  });
});
