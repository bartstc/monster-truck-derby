import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import hornetTruck from "@/data/trucks/hornet.json";
import junkburnerTruck from "@/data/trucks/junkburner.json";
import { createCommand, createFlatArena, seconds } from "@/test-lib/run-sim";

import { Sim } from "../sim";
import { type SimEvent, type TruckState } from "../types";

import { isInFront } from "./sting";

const { sting } = hornetTruck;

interface Punch {
  dmg: number;
  attacker: TruckState;
  events: SimEvent[];
}

/** A Hornet drives into a truck that stands and looks to `yawRad`. The Hornet looks to +Z. */
const punch = async (yawRad: number, loaded: boolean): Promise<Punch> => {
  const sim = await Sim.create({
    seed: 1,
    arena: createFlatArena(),
    combat: combatData,
    trucks: [
      {
        type: "hornet",
        tuning: structuredClone(hornetTruck),
        point: { x: 0, y: 1.4, z: 0, yawRad: 0 },
      },
      {
        type: "junkburner",
        tuning: structuredClone(junkburnerTruck),
        point: { x: 0, y: 1.4, z: 30, yawRad },
      },
    ],
  });
  const [attacker] = sim.curr.trucks;
  for (let i = 0; i < seconds(6); i++) {
    attacker.powerTicks = loaded ? 5 : 0;
    attacker.boostMeter = 0;
    sim.step([createCommand({ throttle: 1 })]);
    const hit = sim.events.find((event) => event.t === "hit");
    if (hit?.t !== "hit") continue;
    const result = {
      dmg: hit.dmg,
      attacker: structuredClone(attacker),
      events: [...sim.events],
    };
    sim.dispose();
    return result;
  }
  throw new Error("No hit");
};

const isSting = (event: SimEvent): boolean =>
  event.t === "power" && event.power === "sting";

describe("Sting", () => {
  it.each([
    ["side", Math.PI / 2],
    ["rear", 0],
  ])(
    "gives 50%% more damage and a full boost at the %s",
    async (_name, yawRad) => {
      const normal = await punch(yawRad, false);
      const { dmg, attacker, events } = await punch(yawRad, true);

      expect(dmg).toBeCloseTo(normal.dmg * sting.damageFactor, 5);
      expect(attacker.boostMeter).toBeGreaterThan(0.99);
      expect(events.filter(isSting)).toHaveLength(1);
      expect(attacker.powerTicks).toBe(0);
      expect(attacker.powerCooldownTicks).toBeGreaterThan(
        seconds(sting.cooldownSeconds) - 2
      );
    }
  );

  it("is a normal punch at the nose, and uses the power", async () => {
    const normal = await punch(Math.PI, false);
    const { dmg, attacker, events } = await punch(Math.PI, true);

    expect(dmg).toBeCloseTo(normal.dmg, 5);
    expect(attacker.boostMeter).toBeLessThan(0.1);
    expect(events.some(isSting)).toBe(false);
    expect(attacker.powerTicks).toBe(0);
    expect(attacker.powerCooldownTicks).toBeGreaterThan(
      seconds(sting.cooldownSeconds) - 2
    );
  });
});

describe("isInFront", () => {
  const HALF = Math.SQRT1_2;
  const target = (rot: TruckState["rot"]): TruckState =>
    ({ pos: { x: 0, y: 0, z: 0 }, rot }) as TruckState;
  const at = (degrees: number) => ({
    x: Math.sin((degrees * Math.PI) / 180) * 4,
    y: 0,
    z: Math.cos((degrees * Math.PI) / 180) * 4,
  });

  it.each([
    ["on its wheels", { x: 0, y: 0, z: 0, w: 1 }],
    ["on its side", { x: 0, y: 0, z: HALF, w: HALF }],
    ["on its roof", { x: 0, y: 0, z: 1, w: 0 }],
  ])("has a cone of 45 degrees for a truck %s", (_name, rot) => {
    expect(isInFront(at(44), target(rot), sting.frontDot)).toBe(true);
    expect(isInFront(at(-44), target(rot), sting.frontDot)).toBe(true);
    expect(isInFront(at(46), target(rot), sting.frontDot)).toBe(false);
    expect(isInFront(at(180), target(rot), sting.frontDot)).toBe(false);
  });

  it("has no front for a truck with its nose up", () => {
    const rot = { x: -HALF, y: 0, z: 0, w: HALF };
    expect(isInFront(at(0), target(rot), sting.frontDot)).toBe(false);
  });
});
