import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import demolisherTruck from "@/data/trucks/demolisher.json";
import junkburnerTruck from "@/data/trucks/junkburner.json";
import nomadTruck from "@/data/trucks/nomad.json";
import { hashMaterial } from "@/test-lib/determinism";
import { createCommand, createFlatArena, seconds } from "@/test-lib/run-sim";

import { type SpawnPoint } from "../arena";
import { Sim } from "../sim";
import { type SimEvent } from "../types";
import { type TruckTuning } from "../vehicle/truck";

const ball = demolisherTruck.wreckingBall;
const ACTIVE = seconds(ball.activeSeconds);
const PRESS = seconds(ball.telegraphSeconds) + ACTIVE;
const FACING_X = Math.PI / 2;

interface Target {
  point: Partial<SpawnPoint>;
  tuning?: TruckTuning;
}

/** Truck 1 is Demolisher at the center. It looks along +Z, and +X is its left side. The trucks are at rest. */
const createMatch = async (targets: Target[]): Promise<Sim> => {
  const sim = await Sim.create({
    seed: 1,
    arena: createFlatArena(),
    combat: combatData,
    trucks: [
      {
        type: "demolisher",
        tuning: structuredClone(demolisherTruck),
        point: { x: 0, y: 1.4, z: 0, yawRad: 0 },
      },
      ...targets.map(({ tuning = junkburnerTruck, point }) => ({
        type: "target",
        tuning: structuredClone(tuning),
        point: { x: 0, y: 1.4, z: 0, yawRad: 0, ...point },
      })),
    ],
  });
  for (let i = 0; i < seconds(1); i++) sim.step([]);
  return sim;
};

/** Presses the power, runs `ticks` ticks, and gives all events. `before` runs before each tick. */
const swing = (
  sim: Sim,
  ticks = PRESS + 10,
  before: (tick: number) => void = () => undefined
): SimEvent[] => {
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    before(i);
    sim.step([createCommand({ power: i === 0 })]);
    events.push(...sim.events);
  }
  return events;
};

const ballHits = (events: readonly SimEvent[], target?: number) =>
  events.flatMap((event) =>
    event.t === "powerHit" && (!target || event.b === target) ? [event] : []
  );

describe("Wrecking Ball", () => {
  it("goes around the truck exactly two times in 120 steps", async () => {
    // The ball passes the left side, the front and then the right side.
    const sim = await createMatch([
      { point: { x: 4.2, yawRad: FACING_X } },
      { point: { z: 5.5 } },
      { point: { x: -4.2, yawRad: FACING_X } },
    ]);
    const order: number[] = [];
    let steps = 0;
    for (let i = 0; i < PRESS + seconds(2); i++) {
      sim.step([createCommand({ power: i === 0 })]);
      // The step that starts with `ACTIVE` ticks is the first step of the ball.
      if (i >= PRESS - ACTIVE && i < PRESS) steps += 1;
      for (const { b } of ballHits(sim.events)) order.push(b);
      expect(sim.curr.trucks[0].powerTicks > 0).toBe(i < PRESS - 1);
    }
    expect(steps).toBe(120);
    expect(order).toEqual([2, 3, 4, 2, 3, 4]);
    sim.dispose();
  });

  it("hits a truck that stands beside it two times, for 12% of its HP", async () => {
    const sim = await createMatch([{ point: { x: 4.2, yawRad: FACING_X } }]);
    const events = swing(sim);
    const target = sim.curr.trucks[1];
    expect(ballHits(events)).toHaveLength(2);
    expect(target.hp).toBeCloseTo(target.maxHp * 0.88);
    sim.dispose();
  });

  it("does not hit a truck that is 7 m away", async () => {
    const sim = await createMatch([{ point: { x: 7 } }, { point: { z: 7 } }]);
    expect(ballHits(swing(sim))).toHaveLength(0);
    sim.dispose();
  });

  it("hits two trucks on opposite sides in each turn", async () => {
    const sim = await createMatch([
      { point: { x: 4.2, yawRad: FACING_X } },
      { point: { x: -4.2, yawRad: FACING_X } },
    ]);
    const events = swing(sim);
    expect(ballHits(events, 2)).toHaveLength(2);
    expect(ballHits(events, 3)).toHaveLength(2);
    sim.dispose();
  });

  it("does not get its damage back from the spikes of Nomad", async () => {
    const sim = await createMatch([
      { tuning: nomadTruck, point: { x: 4.2, yawRad: FACING_X } },
    ]);
    const [demolisher, nomad] = sim.curr.trucks;
    const events = swing(sim, PRESS, () => {
      nomad.powerTicks = 60;
    });
    expect(ballHits(events).length).toBeGreaterThan(0);
    expect(nomad.hp).toBeLessThan(nomad.maxHp);
    expect(demolisher.hp).toBe(demolisher.maxHp);
    sim.dispose();
  });

  it("stops at once when a stun hits the truck", async () => {
    const sim = await createMatch([{ point: { x: 4.2, yawRad: FACING_X } }]);
    const [demolisher] = sim.curr.trucks;
    const stop = PRESS - ACTIVE + 40;
    const events = swing(sim, stop + 60, (tick) => {
      if (tick === stop) demolisher.stunTicks = seconds(1);
    });
    expect(ballHits(events)).toHaveLength(1);
    expect(demolisher.powerTicks).toBe(0);
    expect(demolisher.powerCooldownTicks).toBe(
      seconds(ball.cooldownSeconds) - 60
    );
    sim.dispose();
  });

  it("gives the same state for the same commands", async () => {
    const run = async () => {
      const sim = await createMatch([
        { point: { x: 4.2 } },
        { tuning: nomadTruck, point: { x: -3, z: 3 } },
      ]);
      swing(sim, PRESS + 60);
      const hash = hashMaterial(sim);
      sim.dispose();
      return hash;
    };
    expect(await run()).toEqual(await run());
  });
});
