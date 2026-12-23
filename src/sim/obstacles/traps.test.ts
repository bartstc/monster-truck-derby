import { describe, expect, it } from "vitest";

import obstacles from "@/data/obstacles.json";
import { type SpikesData } from "@/sim/arena";
import { DT } from "@/sim/constants";
import { type Sim } from "@/sim/sim";
import { type SimEvent } from "@/sim/types";
import { createDrive, createMatch, hold, seconds } from "@/test-lib/run-sim";

const { pit, spikes } = obstacles.traps;

type TrapHit = Extract<SimEvent, { t: "trapHit" }>;

/** Runs the sim and collects the trap events. */
const run = (sim: Sim, ticks: number, keys = {}): TrapHit[] => {
  const hits: TrapHit[] = [];
  for (let i = 0; i < ticks; i++) {
    hold(sim, 1, keys);
    for (const event of sim.events) if (event.t === "trapHit") hits.push(event);
  }
  return hits;
};

describe("fire pit", () => {
  it("burns a truck that stands in it, with one event", async () => {
    const sim = await createDrive({}, { pits: [{ x: 0, z: 0, radius: 4 }] });

    const hits = run(sim, seconds(1));

    const [truck] = sim.curr.trucks;
    expect(truck.maxHp - truck.hp).toBeCloseTo(
      truck.maxHp * pit.damageShare,
      0
    );
    expect(hits).toMatchObject([{ trap: "pit", e: 1, by: undefined }]);
    sim.dispose();
  });

  it("does not add the damage of two fires", async () => {
    const pits = [
      { x: 0, z: 0, radius: 4 },
      { x: 1, z: 0, radius: 4 },
    ];
    const sim = await createDrive({}, { pits });

    run(sim, seconds(1));

    const [truck] = sim.curr.trucks;
    expect(truck.maxHp - truck.hp).toBeCloseTo(
      truck.maxHp * pit.damageShare,
      0
    );
    sim.dispose();
  });

  it("burns for a short time after the truck leaves", async () => {
    const sim = await createDrive({}, { pits: [{ x: 0, z: 0, radius: 4 }] });
    const truck = hold(sim, seconds(5), { throttle: 1 }, (t) => t.pos.z > 4);

    const left = truck.hp;
    hold(sim, seconds(pit.burnSeconds + 0.5), { throttle: 1 });

    const ticks = seconds(pit.burnSeconds);
    const burn = truck.maxHp * pit.burnShare * DT * ticks;
    expect(left - truck.hp).toBeGreaterThan(burn * 0.95);
    expect(left - truck.hp).toBeLessThan(burn * 1.05);
    expect(truck.pitTicks).toBe(0);
    sim.dispose();
  });

  it("gives the damage and the KO to the truck that rammed the victim", async () => {
    const sim = await createMatch([{}, { z: 40 }], {
      pits: [{ x: 0, z: 0, radius: 4 }],
    });
    const [victim, pusher] = sim.curr.trucks;
    victim.hp = 20;
    victim.rammedBy = 2;
    victim.rammedTicks = 10;

    let by: number | undefined;
    for (let i = 0; i < seconds(1); i++) {
      hold(sim, 1);
      for (const e of sim.events) if (e.t === "eliminated") by = e.by;
    }

    expect(victim.hp).toBe(0);
    expect(by).toBe(2);
    expect(pusher.trapDealt).toBeCloseTo(20);
    sim.dispose();
  });
});

describe("spike wall", () => {
  const wall: SpikesData = { x: 0, z: 40, normalX: 0, normalZ: -1, width: 12 };
  const drive = (section: SpikesData) =>
    createDrive({}, { halfSize: 40, spikes: [section] });

  it("hits a fast truck one time, and at most with the limit", async () => {
    const sim = await drive(wall);

    const hits = run(sim, seconds(4), { throttle: 1, boost: true });

    const { maxHp } = sim.curr.trucks[0];
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ trap: "spikes", e: 1 });
    expect(hits[0].dmg).toBeGreaterThan(maxHp * 0.1);
    expect(hits[0].dmg).toBeLessThanOrEqual(maxHp * spikes.maxShare + 1e-6);
    sim.dispose();
  });

  it("does nothing beside the spikes", async () => {
    const sim = await drive({ ...wall, x: 20 });

    const hits = run(sim, seconds(4), { throttle: 1, boost: true });

    expect(hits).toHaveLength(0);
    sim.dispose();
  });

  it("records the truck that rammed the victim", async () => {
    const sim = await createMatch([{}, { z: 12 }], {
      halfSize: 40,
      spikes: [wall],
    });

    const victim = sim.curr.trucks[1];
    let rammed = false;
    for (let i = 0; i < seconds(4) && !rammed; i++) {
      hold(sim, 1, { throttle: 1, boost: true });
      rammed = sim.events.some((e) => e.t === "hit" && e.b === 2);
    }

    expect(rammed).toBe(true);
    expect(victim.rammedBy).toBe(1);
    sim.dispose();
  });
});
