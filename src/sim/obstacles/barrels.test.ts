import { describe, expect, it } from "vitest";

import obstacles from "@/data/obstacles.json";
import { type Sim } from "@/sim/sim";
import { type SimEvent } from "@/sim/types";
import { createDrive, createMatch, hold, seconds } from "@/test-lib/run-sim";

const { barrel } = obstacles.traps;

/** Runs the sim and collects the events with their ticks. */
const run = (sim: Sim, ticks: number, keys = {}) => {
  const log: { tick: number; event: SimEvent }[] = [];
  for (let i = 0; i < ticks; i++) {
    hold(sim, 1, keys);
    for (const event of sim.events) log.push({ tick: sim.curr.tick, event });
  }
  return log;
};

const explosions = (log: ReturnType<typeof run>) =>
  log.filter(({ event }) => event.t === "explosion");

/** The share of max HP that the barrels took from a truck. The rams of the trucks do not count. */
const barrelShare = (
  sim: Sim,
  log: ReturnType<typeof run>,
  id: number
): number => {
  let damage = 0;
  for (const { event } of log) {
    if (event.t === "trapHit" && event.e === id) damage += event.dmg;
  }
  return damage / sim.curr.trucks[id - 1].maxHp;
};

const lostShare = (sim: Sim, index: number): number => {
  const { hp, maxHp } = sim.curr.trucks[index];
  return (maxHp - hp) / maxHp;
};

describe("explosive barrel", () => {
  it("explodes after its fuse when a fast truck hits it, and does not come back", async () => {
    const sim = await createDrive({}, { barrels: [{ x: 0, z: 20 }] });

    let litAt = 0;
    for (let i = 0; i < seconds(5) && litAt === 0; i++) {
      hold(sim, 1, { throttle: 1 });
      if (sim.curr.barrels[0].phase === "lit") litAt = sim.curr.tick;
    }
    const log = explosions(run(sim, seconds(2)));

    expect(litAt).toBeGreaterThan(0);
    expect(log).toHaveLength(1);
    expect(log[0].tick - litAt).toBe(seconds(barrel.fuseSeconds));
    expect(sim.curr.barrels[0].phase).toBe("gone");
    expect(lostShare(sim, 0)).toBeGreaterThan(0.05);
    expect(lostShare(sim, 0)).toBeLessThanOrEqual(barrel.damageShare + 1e-6);
    sim.dispose();
  });

  it("does not stop a fast truck, and moves away", async () => {
    const sim = await createDrive({}, { barrels: [{ x: 0, z: 20 }] });
    const [barrelState] = sim.curr.barrels;
    const [truck] = sim.curr.trucks;

    let speed = 0;
    for (let i = 0; i < seconds(5) && barrelState.phase === "idle"; i++) {
      speed = truck.speed;
      hold(sim, 1, { throttle: 1 });
    }
    run(sim, 10, { throttle: 1 });

    expect(barrelState.phase).toBe("lit");
    expect(truck.speed).toBeGreaterThan(speed * 0.9);
    expect(barrelState.pos.z).toBeGreaterThan(21);
    sim.dispose();
  });

  it("does not explode when a slow truck touches it", async () => {
    const sim = await createDrive({}, { barrels: [{ x: 0, z: 4 }] });

    for (let i = 0; i < seconds(3); i++) {
      hold(sim, 1, { throttle: sim.curr.trucks[0].speed < 2 ? 0.3 : 0 });
    }

    expect(sim.curr.barrels[0].phase).toBe("idle");
    sim.dispose();
  });

  it("lights the next barrel, and one chain has a damage limit", async () => {
    const barrels = [-1.2, 1.2, 3.6].map((x) => ({ x, z: 20 }));
    const sim = await createMatch([{}, { z: 23 }], { barrels });

    // Truck 2 stands near all barrels, and the first one explodes at once.
    const [first] = sim.curr.barrels;
    first.phase = "lit";
    first.fuseTicks = 1;
    const log = run(sim, seconds(2));

    expect(explosions(log)).toHaveLength(3);
    expect(barrelShare(sim, log, 2)).toBeGreaterThan(barrel.damageShare);
    expect(barrelShare(sim, log, 2)).toBeLessThanOrEqual(
      barrel.maxChainShare + 1e-6
    );
    sim.dispose();
  });

  it("gives the KO to the truck that rammed the truck into the barrel", async () => {
    const sim = await createMatch([{ z: 17 }, { z: 60 }], {
      barrels: [{ x: 0, z: 20 }],
    });
    const [victim, pusher] = sim.curr.trucks;
    victim.hp = 1;
    const [state] = sim.curr.barrels;
    state.phase = "lit";
    state.fuseTicks = 1;
    state.by = 2;

    const log = run(sim, 2);

    expect(victim.hp).toBe(0);
    expect(log.map(({ event }) => event)).toContainEqual({
      t: "eliminated",
      e: 1,
      by: 2,
    });
    expect(pusher.trapDealt).toBeCloseTo(1);
    sim.dispose();
  });
});
