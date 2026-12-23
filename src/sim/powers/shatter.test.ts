import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import frostTruck from "@/data/trucks/frost.json";
import junkburnerTruck from "@/data/trucks/junkburner.json";
import { hashMaterial } from "@/test-lib/determinism";
import { createCommand, createFlatArena, seconds } from "@/test-lib/run-sim";

import { Sim } from "../sim";
import { type TruckState } from "../types";

const { cryo } = frostTruck;
const FROST = 1;
const TARGET = 2;
const OTHER_FROST = 3;

/** Truck 1 is a Frost that drives at the side of truck 2. Truck 3 is a second Frost, far away. */
const createMatch = (attacker = frostTruck): Promise<Sim> =>
  Sim.create({
    seed: 1,
    arena: createFlatArena(),
    combat: combatData,
    trucks: [
      {
        type: "attacker",
        tuning: structuredClone(attacker),
        point: { x: 0, y: 1.4, z: 0, yawRad: 0 },
      },
      {
        type: "junkburner",
        tuning: structuredClone(junkburnerTruck),
        point: { x: 0, y: 1.4, z: 30, yawRad: Math.PI / 2 },
      },
      {
        type: "frost",
        tuning: structuredClone(frostTruck),
        point: { x: 40, y: 1.4, z: 0, yawRad: 0 },
      },
    ],
  });

/** Drives until the first hit on the target. `prepare` changes the target before each tick. */
const untilHit = (
  sim: Sim,
  prepare: (target: TruckState) => void = () => undefined
): { dmg: number; lost: number; target: TruckState } => {
  const target = sim.curr.trucks[TARGET - 1];
  for (let i = 0; i < seconds(6); i++) {
    prepare(target);
    const { hp } = target;
    sim.step([createCommand({ throttle: 1 })]);
    for (const event of sim.events) {
      if (event.t !== "hit" || event.b !== TARGET) continue;
      return { dmg: event.dmg, lost: hp - target.hp, target };
    }
  }
  throw new Error("No hit");
};

const frozenBy =
  (owner: number) =>
  (target: TruckState): void => {
    target.frozenTicks = 30;
    target.frozenBy = owner;
  };

describe("Shatter", () => {
  it("adds 40% to the ram on a truck that Frost froze, and ends the freeze", async () => {
    const open = untilHit(await createMatch());
    const { dmg, lost, target } = untilHit(
      await createMatch(),
      frozenBy(FROST)
    );

    expect(cryo.shatterBonus).toBe(0.4);
    expect(open.dmg).toBeGreaterThan(cryo.minDamage);
    expect(dmg).toBeCloseTo(open.dmg * 1.4, 5);
    expect(lost).toBeCloseTo(dmg, 5);
    expect(target.frozenTicks).toBe(0);
  });

  it("gives no bonus for the freeze of another Frost", async () => {
    const open = untilHit(await createMatch());
    const hit = untilHit(await createMatch(), frozenBy(OTHER_FROST));
    expect(hit.dmg).toBeCloseTo(open.dmg, 5);
    expect(hit.target.frozenTicks).toBeGreaterThan(0);
  });

  it("gives no bonus to another truck type", async () => {
    const create = () =>
      createMatch(junkburnerTruck as unknown as typeof frostTruck);
    const open = untilHit(await create());
    // The id of the attacker is correct, but the attacker has no Cryo.
    const hit = untilHit(await create(), frozenBy(FROST));
    expect(hit.dmg).toBeCloseTo(open.dmg, 5);
    expect(hit.target.frozenTicks).toBeGreaterThan(0);
  });

  it("does not break the ice with a weak contact", async () => {
    const weak = {
      ...frostTruck,
      cryo: { ...cryo, minDamage: 10_000 },
    };
    const hit = untilHit(await createMatch(weak), frozenBy(FROST));
    expect(hit.target.frozenTicks).toBeGreaterThan(0);
  });

  it("works one time for the freeze of a real punch", async () => {
    const sim = await createMatch();
    const [frost, target] = sim.curr.trucks;
    // The target is chilled, so this punch freezes it. The freezing punch has no bonus.
    const open = untilHit(await createMatch());
    const punch = untilHit(sim, (state) => {
      state.chillTicks = 30;
      frost.powerTicks = 30;
    });
    expect(punch.dmg).toBeCloseTo(open.dmg, 5);
    expect(target.frozenTicks).toBeGreaterThan(0);
    expect(target.frozenBy).toBe(FROST);

    // The frozen target stays frozen until the next ram, and the ram after it finds no ice.
    const second = untilHit(sim, (state) => {
      state.frozenTicks = 30;
    });
    expect(second.target.frozenTicks).toBe(0);
    expect(second.target.freezeImmuneTicks).toBeGreaterThan(0);
  });

  it("is the same in two equal matches", async () => {
    const run = async (): Promise<Uint8Array> => {
      const sim = await createMatch();
      untilHit(sim, frozenBy(FROST));
      for (let i = 0; i < seconds(1); i++) sim.step([]);
      return hashMaterial(sim);
    };
    expect(await run()).toEqual(await run());
  });
});
