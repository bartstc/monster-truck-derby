import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import junkburnerTruck from "@/data/trucks/junkburner.json";
import bullyTruck from "@/data/trucks/v8-truck.json";
import { hashMaterial } from "@/test-lib/determinism";
import { createCommand, createFlatArena, seconds } from "@/test-lib/run-sim";

import { Sim } from "../sim";
import { type InputCommand } from "../types";
import { type TruckTuning } from "../vehicle/truck";

const { plow } = bullyTruck;
const ACTIVE = seconds(plow.activeSeconds);
const TELEGRAPH = seconds(plow.telegraphSeconds);

/** A Bully that looks to +Z. With `distance`, a truck of 3,000 kg stands there and shows its side. */
const createBully = (
  distance?: number,
  tuning: TruckTuning = bullyTruck
): Promise<Sim> =>
  Sim.create({
    seed: 1,
    arena: createFlatArena(),
    combat: combatData,
    trucks: [
      {
        type: "v8-truck",
        tuning: structuredClone(tuning),
        point: { x: 0, y: 1.4, z: 0, yawRad: 0 },
      },
      ...(distance === undefined
        ? []
        : [
            {
              type: "junkburner",
              tuning: structuredClone(junkburnerTruck),
              point: { x: 0, y: 1.4, z: distance, yawRad: Math.PI / 2 },
            },
          ]),
    ],
  });

/** The physics keep the mass as a 32-bit value. */
const massIn = (sim: Sim): number => {
  // The test reads the body, because the state does not hold the mass.
  const { trucks } = sim as unknown as {
    trucks: { body: { mass: () => number } }[];
  };
  return Math.round(trucks[0].body.mass());
};

const run = (sim: Sim, ticks: number, keys: Partial<InputCommand>): void => {
  for (let i = 0; i < ticks; i++) sim.step([createCommand(keys)]);
};

describe("Plow", () => {
  it("makes the truck 60% heavier for exactly 180 steps", async () => {
    const sim = await createBully();
    const { massKg } = bullyTruck.body;
    const heavy: number[] = [];
    const masses = new Set<number>();
    for (let i = 1; i <= TELEGRAPH + ACTIVE + 20; i++) {
      sim.step([createCommand({ power: i === 1 })]);
      const mass = massIn(sim);
      masses.add(mass);
      if (mass !== massKg) heavy.push(i);
    }
    expect([...masses]).toEqual([massKg, massKg * plow.massFactor]);
    expect(heavy).toHaveLength(180);
    expect(heavy[0]).toBe(TELEGRAPH + 1);
    expect(massIn(sim)).toBe(massKg);
    sim.dispose();
  });

  it("steers half as much only in the active time", async () => {
    const sim = await createBully();
    const [bully] = sim.curr.trucks;
    const { maxSteerRad } = bullyTruck.steering;
    const steer = (powerTicks: number): number => {
      for (let i = 0; i < 40; i++) {
        bully.powerTicks = powerTicks;
        sim.step([createCommand({ steer: 1 })]);
      }
      return Math.abs(bully.wheels[0].steerRad);
    };
    expect(steer(0)).toBeCloseTo(maxSteerRad, 3);
    expect(steer(100)).toBeCloseTo(maxSteerRad * plow.steerShare, 3);
    expect(steer(ACTIVE + 10)).toBeCloseTo(maxSteerRad, 3);
    sim.dispose();
  });

  it("does not sink or jump at the start and the end", async () => {
    const sim = await createBully();
    const [bully] = sim.curr.trucks;
    run(sim, seconds(2), {});
    const { y } = bully.pos;
    let change = 0;
    for (let i = 0; i < TELEGRAPH + ACTIVE + 60; i++) {
      sim.step([createCommand({ power: i === 0 })]);
      change = Math.max(change, Math.abs(bully.pos.y - y));
    }
    expect(change).toBeLessThan(0.1);
    sim.dispose();
  });

  it("reaches 38 m/s, and a boost does not change it", async () => {
    for (const boost of [false, true]) {
      const sim = await createBully();
      const [bully] = sim.curr.trucks;
      let top = 0;
      for (let i = 0; i < seconds(8); i++) {
        bully.powerTicks = 100;
        sim.step([createCommand({ throttle: 1, boost })]);
        top = Math.max(top, bully.speed);
      }
      expect(top).toBeGreaterThan(plow.topSpeed - 2);
      expect(top).toBeLessThan(plow.topSpeed + 0.5);
      sim.dispose();
    }
  });

  it("keeps 60% of its speed after a side hit at 30 m/s", async () => {
    const sim = await createBully(90);
    const [bully] = sim.curr.trucks;
    let atHit = 0;
    for (let i = 0; i < seconds(8) && atHit === 0; i++) {
      // The power starts late, so that the truck is at about 30 m/s at the hit.
      if (bully.pos.z > 55) bully.powerTicks = 100;
      const { speed } = bully;
      const throttle = speed < 30 ? 1 : 0.2;
      sim.step([createCommand({ throttle })]);
      if (sim.events.some(({ t }) => t === "hit")) atHit = speed;
    }
    expect(atHit).toBeGreaterThan(29);
    expect(atHit).toBeLessThan(31);
    let lowest = atHit;
    for (let i = 0; i < 20; i++) {
      bully.powerTicks = 100;
      lowest = Math.min(lowest, bully.speed);
      sim.step([createCommand({ throttle: 1 })]);
    }
    expect(lowest / atHit).toBeGreaterThanOrEqual(0.6);
    // A hit does not end the power.
    expect(bully.powerTicks).toBe(99);
    sim.dispose();
  });

  it("ends at a stun and sets the mass back", async () => {
    const sim = await createBully();
    const [bully] = sim.curr.trucks;
    run(sim, TELEGRAPH + 20, { power: true });
    expect(massIn(sim)).toBeGreaterThan(bullyTruck.body.massKg);
    bully.stunTicks = 10;
    sim.step([]);
    expect(bully.powerTicks).toBe(0);
    expect(bully.powerCooldownTicks).toBe(seconds(plow.cooldownSeconds) - 1);
    expect(massIn(sim)).toBe(bullyTruck.body.massKg);

    bully.powerCooldownTicks = 0;
    bully.powerTicks = ACTIVE + 5;
    bully.stunTicks = 10;
    sim.step([]);
    expect(bully.powerTicks).toBe(0);
    expect(bully.powerCooldownTicks).toBe(
      seconds(plow.stopCooldownSeconds) - 1
    );
    sim.dispose();
  });

  it("gives the same state for the same commands", async () => {
    const play = async (): Promise<Uint8Array> => {
      const sim = await createBully(60);
      run(sim, seconds(6), { throttle: 1, power: true, steer: 0.05 });
      const material = hashMaterial(sim);
      sim.dispose();
      return material;
    };
    expect(await play()).toEqual(await play());
  });
});
