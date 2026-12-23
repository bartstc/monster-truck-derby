import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import gladiatorTruck from "@/data/trucks/gladiator.json";
import junkburnerTruck from "@/data/trucks/junkburner.json";
import nomadTruck from "@/data/trucks/nomad.json";
import { hashMaterial } from "@/test-lib/determinism";
import { createCommand, createFlatArena, seconds } from "@/test-lib/run-sim";

import { type SpawnPoint } from "../arena";
import { Sim } from "../sim";
import { type SimEvent } from "../types";
import { type TruckTuning } from "../vehicle/truck";

import { outerSideOf } from "./blades";

const bladesData = gladiatorTruck.blades;
const ACTIVE = seconds(bladesData.activeSeconds);
const WARNING = seconds(bladesData.telegraphSeconds);
const PRESS = WARNING + ACTIVE;
/** The distance between the centers of two parallel trucks when their tires touch. */
const TOUCH = 2 * outerSideOf(gladiatorTruck.body);

const bladeTruck = (): TruckTuning => structuredClone(gladiatorTruck);

interface Target {
  point: Partial<SpawnPoint>;
  tuning?: TruckTuning;
}

/** Truck 1 has the blades. It is at the center and looks along +Z. The trucks are at rest. */
const createMatch = async (targets: Target[]): Promise<Sim> => {
  const sim = await Sim.create({
    seed: 1,
    arena: createFlatArena(),
    combat: combatData,
    trucks: [
      {
        type: "blades",
        tuning: bladeTruck(),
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
const press = (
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

const cuts = (events: readonly SimEvent[]) =>
  events.flatMap((event) => (event.t === "powerHit" ? [event] : []));

describe("Blades", () => {
  it.each([
    [1.0, 1],
    [1.4, 0],
  ])(
    "passes a truck at a side distance of %s m: %s cut",
    async (gap, count) => {
      const sim = await createMatch([{ point: { x: TOUCH + gap, z: 14 } }]);
      const [, target] = sim.curr.trucks;
      const events: SimEvent[] = [];
      let passed = false;
      for (let i = 0; i < PRESS + seconds(4); i++) {
        const { z } = sim.curr.trucks[0].pos;
        sim.step([createCommand({ throttle: 1, power: i === 40 })]);
        events.push(...sim.events);
        if (z > 20) {
          passed = true;
          break;
        }
      }
      expect(passed).toBe(true);
      expect(events.filter(({ t }) => t === "hit")).toHaveLength(0);
      expect(cuts(events)).toHaveLength(count);
      expect(target.hp).toBeCloseTo(
        target.maxHp * (1 - count * bladesData.damageShare)
      );
      sim.dispose();
    }
  );

  it("does not cut a truck directly in front or behind", async () => {
    const sim = await createMatch([
      { point: { z: 5.2 } },
      { point: { z: -5.2 } },
    ]);
    expect(cuts(press(sim))).toHaveLength(0);
    sim.dispose();
  });

  it("cuts a truck that stays beside it exactly 3 times, 1 s apart", async () => {
    const sim = await createMatch([{ point: { x: TOUCH + 0.6 } }]);
    const at: number[] = [];
    for (let i = 0; i < PRESS + 10; i++) {
      sim.step([createCommand({ power: i === 0 })]);
      if (cuts(sim.events).length > 0) at.push(i);
    }
    expect(at).toEqual([WARNING, WARNING + 60, WARNING + 120]);
    const [, target] = sim.curr.trucks;
    expect(target.hp).toBeCloseTo(target.maxHp * 0.85);
    sim.dispose();
  });

  it("cuts one truck on each side in the same step", async () => {
    const sim = await createMatch([
      { point: { x: TOUCH + 0.6 } },
      { point: { x: -TOUCH - 0.6 } },
    ]);
    press(sim, WARNING);
    expect(cuts(sim.events)).toHaveLength(0);
    sim.step([]);
    expect(cuts(sim.events).map(({ b }) => b)).toEqual([2, 3]);
    sim.dispose();
  });

  it("has the blades out for exactly 240 steps", async () => {
    // A target with a cut in each step shows each step in which the blades are out.
    const sim = await createMatch([{ point: { x: TOUCH + 0.6 } }]);
    const [owner, target] = sim.curr.trucks;
    const events = press(sim, PRESS + 60, () => {
      owner.bladeCuts.fill(0);
      owner.bladeNext.fill(0);
      target.hp = target.maxHp;
    });
    expect(cuts(events)).toHaveLength(240);
    sim.dispose();
  });

  it("does not get its damage back from the spikes of Nomad", async () => {
    const sim = await createMatch([
      { tuning: nomadTruck, point: { x: TOUCH + 0.6 } },
    ]);
    const [owner, nomad] = sim.curr.trucks;
    const events = press(sim, PRESS, () => {
      nomad.powerTicks = 60;
    });
    expect(cuts(events).length).toBeGreaterThan(0);
    expect(nomad.hp).toBeLessThan(nomad.maxHp);
    expect(owner.hp).toBe(owner.maxHp);
    sim.dispose();
  });

  it("gives less damage to a truck with a shield", async () => {
    const sim = await createMatch([{ point: { x: TOUCH + 0.6 } }]);
    const [, target] = sim.curr.trucks;
    target.shieldTicks = seconds(10);
    const [first] = cuts(press(sim));
    expect(first.dmg).toBeCloseTo(
      target.maxHp *
        bladesData.damageShare *
        combatData.powerups.shieldDamageShare
    );
    sim.dispose();
  });

  it("gets the credit for a truck that a cut destroys", async () => {
    const sim = await createMatch([{ point: { x: TOUCH + 0.6 } }]);
    sim.curr.trucks[1].hp = 1;
    expect(press(sim)).toContainEqual({ t: "eliminated", e: 2, by: 1 });
    sim.dispose();
  });

  it.each([
    ["the warning", 5, bladesData.stopCooldownSeconds, 0],
    ["the active time", WARNING + 30, bladesData.cooldownSeconds, 1],
  ])("stops when a stun comes in %s", async (_name, stop, cooldown, count) => {
    const sim = await createMatch([{ point: { x: TOUCH + 0.6 } }]);
    const [owner] = sim.curr.trucks;
    const events = press(sim, stop + 1, (tick) => {
      if (tick === stop) owner.stunTicks = seconds(1);
    });
    expect(cuts(events)).toHaveLength(count);
    expect(owner.powerTicks).toBe(0);
    // The timer counts down one time in the same step.
    expect(owner.powerCooldownTicks).toBe(seconds(cooldown) - 1);
    sim.dispose();
  });

  it("gives the same state for the same commands", async () => {
    const run = async () => {
      const sim = await createMatch([
        { point: { x: TOUCH + 0.6 } },
        { tuning: nomadTruck, point: { x: -TOUCH - 0.4, yawRad: 0.3 } },
      ]);
      press(sim, PRESS + 60);
      const hash = hashMaterial(sim);
      sim.dispose();
      return hash;
    };
    expect(await run()).toEqual(await run());
  });
});
