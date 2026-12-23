import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import hornetData from "@/data/trucks/hornet.json";
import junkburnerData from "@/data/trucks/junkburner.json";
import {
  createCommand,
  createFlatArena,
  hold,
  seconds,
} from "@/test-lib/run-sim";

import { type SpawnPoint } from "../arena";
import { Sim } from "../sim";
import { type SimEvent, type TruckState } from "../types";
import { type StingTuning } from "../vehicle/truck";

import { spendSting } from "./sting";

const { sting } = hornetData;
const DASH_TICKS = seconds(sting.launchSeconds);

/** Truck 1 is a Hornet that looks to +Z. The other trucks are Junkburners. */
const createHornetMatch = (
  others: readonly Partial<SpawnPoint>[] = [],
  {
    halfSize = 400,
    z = 0,
    tuning = {},
  }: { halfSize?: number; z?: number; tuning?: Partial<StingTuning> } = {}
): Promise<Sim> => {
  const hornet = structuredClone(hornetData);
  Object.assign(hornet.sting, tuning);
  const point = { x: 0, y: 1.4, z: 0, yawRad: 0 };
  return Sim.create({
    seed: 1,
    arena: createFlatArena({ halfSize }),
    combat: combatData,
    trucks: [
      { type: "hornet", tuning: hornet, point: { ...point, z } },
      ...others.map((other) => ({
        type: "junkburner",
        tuning: structuredClone(junkburnerData),
        point: { ...point, ...other },
      })),
    ],
  });
};

const upOf = ({ rot }: TruckState): number =>
  1 - 2 * (rot.x * rot.x + rot.z * rot.z);

const press = (sim: Sim, throttle = 0): SimEvent[] => {
  sim.step([createCommand({ power: true, throttle })]);
  return sim.events.filter((e) => e.t === "power");
};

/** The damage of the first punch at a truck that stands in front. The dash adds no speed, so only the bonus changes it. */
const firstPunch = async (
  damageFactor: number,
  distance: number
): Promise<number> => {
  const sim = await createHornetMatch([{ z: distance, yawRad: Math.PI / 2 }], {
    tuning: { addedSpeed: 0, damageFactor },
  });
  let dmg = 0;
  hold(sim, seconds(1), { throttle: 1 });
  expect(press(sim, 1)).toHaveLength(1);
  for (let i = 0; i < seconds(4) && dmg === 0; i++) {
    hold(sim, 1, { throttle: 1 });
    for (const e of sim.events) if (e.t === "hit" && e.a === 1) dmg = e.dmg;
  }
  sim.dispose();
  return dmg;
};

describe("Sting", () => {
  it("adds 18 m/s to the front in 6 steps", async () => {
    const speeds: number[] = [];
    // The throttle and the rolling brake also change the speed, so the test compares two equal drives.
    for (const power of [false, true]) {
      const sim = await createHornetMatch();
      const truck = hold(sim, seconds(1.5), { throttle: 1 });
      const events = power ? press(sim, 1) : [];
      expect(events).toHaveLength(power ? 1 : 0);
      hold(sim, DASH_TICKS - (power ? 1 : 0), { throttle: 1 });
      expect(Math.abs(truck.vel.x)).toBeLessThan(0.1);
      speeds.push(truck.vel.z);
      sim.dispose();
    }
    expect(Math.abs(speeds[1] - speeds[0] - 18)).toBeLessThan(0.5);
  });

  it("is never faster than 50 m/s, and has no sideways part", async () => {
    const sim = await createHornetMatch();
    const truck = hold(sim, seconds(6), { throttle: 1, boost: true });
    const { x } = truck.pos;
    let max = 0;
    press(sim, 1);
    for (let i = 0; i < seconds(1); i++) {
      hold(sim, 1, { throttle: 1, boost: true });
      max = Math.max(max, truck.speed);
    }
    expect(max).toBeGreaterThan(48);
    expect(max).toBeLessThan(50.1);
    expect(Math.abs(truck.pos.x - x)).toBeLessThan(0.1);
    sim.dispose();
  });

  it("goes back to the usual top speed", async () => {
    const sim = await createHornetMatch();
    const truck = hold(sim, seconds(6), { throttle: 1 });
    press(sim, 1);
    hold(sim, DASH_TICKS, { throttle: 1 });
    const fast = truck.speed;
    hold(sim, seconds(2), { throttle: 1 });
    expect(fast).toBeGreaterThan(48);
    expect(truck.speed).toBeLessThan(35.5);
    expect(truck.launchZ).toBe(0);
    sim.dispose();
  });

  it("gives 30% more damage to a punch in the time of the bonus", async () => {
    const normal = await firstPunch(1, 20);
    expect(normal).toBeGreaterThan(sting.minDamage);
    expect((await firstPunch(1.3, 20)) / normal).toBeCloseTo(1.3, 3);
  });

  it("gives no bonus to a punch after 60 steps", async () => {
    const normal = await firstPunch(1, 60);
    expect(normal).toBeGreaterThan(sting.minDamage);
    expect(await firstPunch(1.3, 60)).toBeCloseTo(normal, 3);
  });

  it("uses the bonus one time, and not for a weak punch", async () => {
    const sim = await createHornetMatch();
    const [state] = sim.curr.trucks;
    hold(sim, seconds(1));
    press(sim);
    const truck = { state, tuning: hornetData };
    expect(spendSting(truck, sting.minDamage - 1)).toBe(1);
    expect(spendSting(truck, 100)).toBe(1.3);
    expect(spendSting(truck, 100)).toBe(1);
    sim.dispose();
  });

  it("stops at a wall", async () => {
    const halfSize = 40;
    const sim = await createHornetMatch([], { halfSize, z: 20 });
    const truck = hold(sim, seconds(1), { throttle: 1 });
    press(sim, 1);
    let max = 0;
    for (let i = 0; i < 90; i++) {
      hold(sim, 1, { throttle: 1 });
      max = Math.max(max, truck.pos.z);
    }
    expect(max).toBeGreaterThan(halfSize - 4);
    expect(max).toBeLessThan(halfSize - hornetData.body.halfLength + 0.2);
    expect(truck.launchZ).toBe(0);
    sim.dispose();
  });

  it("does not move through a truck", async () => {
    const sim = await createHornetMatch([{ z: 5.5 }]);
    hold(sim, seconds(1));
    press(sim, 1);
    let hits = 0;
    const [hornet, other] = sim.curr.trucks;
    for (let i = 0; i < 60; i++) {
      hold(sim, 1, { throttle: 1 });
      hits += sim.events.filter((e) => e.t === "hit").length;
      expect(hornet.pos.z).toBeLessThan(other.pos.z - 3);
    }
    expect(hits).toBeGreaterThan(0);
    sim.dispose();
  });

  it("does not flip the truck in 100 dashes at top speed", async () => {
    const sim = await createHornetMatch([], {
      halfSize: 6000,
      z: -5900,
      tuning: { cooldownSeconds: 1 },
    });
    const truck = hold(sim, seconds(6), { throttle: 1 });
    let dashes = 0;
    let minUp = 1;
    for (let i = 0; i < 100; i++) {
      dashes += press(sim, 1).length;
      for (let t = 0; t < seconds(1); t++) {
        hold(sim, 1, { throttle: 1 });
        minUp = Math.min(minUp, upOf(truck));
      }
    }
    expect(dashes).toBe(100);
    expect(minUp).toBeGreaterThan(0.95);
    sim.dispose();
  });

  it("gives the same state for the same commands", async () => {
    const run = async (): Promise<string> => {
      const sim = await createHornetMatch([{ x: 1, z: 20, yawRad: 2 }]);
      hold(sim, seconds(1), { throttle: 1 });
      press(sim, 1);
      hold(sim, seconds(2), { throttle: 1, steer: 0.4 });
      const state = JSON.stringify(sim.curr);
      sim.dispose();
      return state;
    };
    expect(await run()).toBe(await run());
  });

  it("starts the cooldown at the press", async () => {
    const sim = await createHornetMatch();
    hold(sim, seconds(1));
    expect(press(sim)).toHaveLength(1);
    let next = 0;
    for (let i = 1; next === 0 && i < 1000; i++) {
      if (press(sim).length > 0) next = i;
    }
    expect(Math.abs(next - seconds(sting.cooldownSeconds))).toBeLessThanOrEqual(
      1
    );
    sim.dispose();
  });

  it("does nothing in the air, or while the truck is stunned or frozen", async () => {
    const sim = await createHornetMatch();
    const truck = hold(sim, seconds(1));
    truck.stunTicks = 10;
    expect(press(sim)).toHaveLength(0);
    truck.stunTicks = 0;
    truck.frozenTicks = 10;
    expect(press(sim)).toHaveLength(0);
    truck.frozenTicks = 0;
    for (const wheel of truck.wheels) wheel.contact = false;
    expect(press(sim)).toHaveLength(0);
    expect(truck.powerCooldownTicks).toBe(0);
    sim.dispose();
  });
});
