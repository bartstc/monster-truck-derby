import { describe, expect, it } from "vitest";

import combatData from "@/data/combat.json";
import junkburnerTruck from "@/data/trucks/junkburner.json";
import mammothTruck from "@/data/trucks/mammoth.json";
import nomadTruck from "@/data/trucks/nomad.json";
import { hashMaterial } from "@/test-lib/determinism";
import { createCommand, createFlatArena, seconds } from "@/test-lib/run-sim";

import { type SpawnPoint } from "../arena";
import { Sim } from "../sim";
import { type SimEvent, type TruckState } from "../types";
import { type TruckTuning } from "../vehicle/truck";

const { spikes } = nomadTruck;
const FACING_X = Math.PI / 2;

/** Truck 1 is the attacker. Truck 2 is a Nomad that stands and shows its side. */
const createPair = (
  attacker: TruckTuning = junkburnerTruck,
  point: Partial<SpawnPoint> = {},
  arena = createFlatArena()
): Promise<Sim> =>
  Sim.create({
    seed: 1,
    arena,
    combat: combatData,
    trucks: [
      {
        type: "attacker",
        tuning: structuredClone(attacker),
        point: { x: 0, y: 1.4, z: 0, yawRad: 0, ...point },
      },
      {
        type: "nomad",
        tuning: structuredClone(nomadTruck),
        point: { x: 0, y: 1.4, z: 30, yawRad: FACING_X },
      },
    ],
  });

interface Hit {
  dmg: number;
  /** The HP that each truck lost in the tick of the hit. */
  lost: number[];
  events: SimEvent[];
  sim: Sim;
}

/** Drives until the first hit. `prepare` changes the states before each tick. */
const untilHit = (
  sim: Sim,
  prepare: (attacker: TruckState, nomad: TruckState) => void
): Hit => {
  const { trucks } = sim.curr;
  for (let i = 0; i < seconds(6); i++) {
    prepare(trucks[0], trucks[1]);
    const before = trucks.map(({ hp }) => hp);
    sim.step([createCommand({ throttle: 1 })]);
    const hit = sim.events.find((event) => event.t === "hit");
    if (hit?.t !== "hit") continue;
    const lost = trucks.map(({ hp }, j) => before[j] - hp);
    return { dmg: hit.dmg, lost, events: [...sim.events], sim };
  }
  throw new Error("No hit");
};

const isPower = (event: SimEvent): boolean => event.t === "power";
const out = (_: TruckState, nomad: TruckState): void => {
  nomad.powerTicks = 5;
};

describe("Hidden Spikes", () => {
  it("gives the ram damage to the attacker", async () => {
    const open = untilHit(await createPair(), () => undefined);
    const { dmg, lost } = untilHit(await createPair(), out);

    expect(dmg).toBeCloseTo(open.dmg, 5);
    expect(dmg).toBeGreaterThan(100);
    expect(lost[1]).toBe(0);
    const limit = junkburnerTruck.maxHp * spikes.maxReturnShare;
    expect(lost[0] - open.lost[0]).toBeCloseTo(Math.min(dmg, limit), 5);
  });

  it("does not protect after the power", async () => {
    const { dmg, lost } = untilHit(await createPair(), () => undefined);
    expect(lost[1]).toBeCloseTo(dmg, 5);
  });

  it("pushes a near truck away at the press, without damage", async () => {
    const { pushRadius, pushSpeed } = spikes;
    for (const side of [-1, 1]) {
      const sim = await createPair(junkburnerTruck, {
        z: 30 + side * (pushRadius - 1),
      });
      for (let i = 0; i < seconds(1); i++) sim.step([]);
      const [other, nomad] = sim.curr.trucks;
      const start = other.pos.z;
      sim.step([createCommand({ entity: 2, power: true })]);
      expect(sim.events.filter(isPower)).toHaveLength(1);
      expect(other.vel.z * side).toBeGreaterThan(pushSpeed * 0.8);
      for (let i = 0; i < seconds(1); i++) sim.step([]);
      expect((other.pos.z - start) * side).toBeGreaterThan(1.5);
      expect(other.hp).toBe(other.maxHp);
      expect(nomad.hp).toBe(nomad.maxHp);
      sim.dispose();
    }
  });

  it("does not push a truck out of the radius", async () => {
    const sim = await createPair(junkburnerTruck, {
      z: 30 - spikes.pushRadius - 1,
    });
    for (let i = 0; i < seconds(1); i++) sim.step([]);
    sim.step([createCommand({ entity: 2, power: true })]);
    expect(Math.abs(sim.curr.trucks[0].vel.z)).toBeLessThan(0.5);
    sim.dispose();
  });

  it("returns at most 25% of the maximum HP of the attacker", async () => {
    const sim = await createPair({ ...junkburnerTruck, maxHp: 200 });
    const { dmg, lost } = untilHit(sim, out);
    expect(dmg).toBeGreaterThan(100);
    // The attacker also gets a very small damage from its own hit.
    expect(lost[0]).toBeCloseTo(50, 1);
  });

  it("returns less damage to an attacker with a shield", async () => {
    const sim = await createPair({ ...junkburnerTruck, maxHp: 200 });
    const { lost } = untilHit(sim, (attacker, nomad) => {
      attacker.shieldTicks = 5;
      nomad.powerTicks = 5;
    });
    const { shieldDamageShare } = combatData.powerups;
    expect(lost[0]).toBeCloseTo(50 * shieldDamageShare, 1);
  });

  it("gives Nomad the credit for a truck that it destroys", async () => {
    const { events } = untilHit(await createPair(), (attacker, nomad) => {
      attacker.hp = 10;
      nomad.powerTicks = 5;
    });
    expect(events).toContainEqual({ t: "eliminated", e: 1, by: 2 });
  });

  it("keeps the spikes out for exactly 180 steps", async () => {
    const sim = await createPair();
    const nomad = sim.curr.trucks[1];
    let started = 0;
    let ended = 0;
    for (let i = 1; ended === 0; i++) {
      sim.step([createCommand({ entity: 2, power: true })]);
      if (sim.events.some(isPower)) started = i;
      if (nomad.powerTicks === 0) ended = i;
    }
    expect(started).toBe(1);
    expect(ended - started + 1).toBe(180);
    expect(nomad.powerCooldownTicks).toBe(seconds(spikes.cooldownSeconds));
    sim.dispose();
  });

  it("gives no ram damage between two trucks with spikes out", async () => {
    const sim = await createPair(nomadTruck);
    const { dmg, lost } = untilHit(sim, (attacker, nomad) => {
      attacker.powerTicks = 5;
      nomad.powerTicks = 5;
    });
    expect(dmg).toBeGreaterThan(50);
    expect(lost).toEqual([0, 0]);
  });

  it("does not protect against a fire and a wall", async () => {
    const wall = createFlatArena({ halfSize: 60 });
    const sim = await Sim.create({
      seed: 1,
      arena: wall,
      combat: combatData,
      trucks: [
        {
          type: "nomad",
          tuning: structuredClone(nomadTruck),
          point: { x: 0, y: 1.4, z: 0, yawRad: 0 },
        },
        {
          type: "hades",
          tuning: (await import("@/data/trucks/hades.json")).default,
          point: { x: 40, y: 1.4, z: -40, yawRad: 0 },
        },
      ],
    });
    const [nomad] = sim.curr.trucks;
    nomad.powerTicks = 5;
    nomad.fireTicks = 5;
    nomad.fireOwner = 2;
    const { hp } = nomad;
    sim.step([]);
    expect(nomad.hp).toBeLessThan(hp);
    nomad.fireTicks = 0;

    let wallDamage = 0;
    for (let i = 0; i < seconds(8) && wallDamage === 0; i++) {
      nomad.powerTicks = 5;
      const before = nomad.hp;
      sim.step([createCommand({ throttle: 1 })]);
      for (const event of sim.events) {
        if (event.t !== "wallHit" || event.dmg === 0) continue;
        wallDamage = event.dmg;
        expect(before - nomad.hp).toBeCloseTo(wallDamage, 5);
      }
    }
    expect(wallDamage).toBeGreaterThan(0);
    sim.dispose();
  });

  it("lets a Mammoth throw move Nomad, and gives the damage back", async () => {
    const { sim, dmg, lost, events } = untilHit(
      await createPair(mammothTruck),
      (attacker, nomad) => {
        attacker.powerTicks = 5;
        nomad.powerTicks = 5;
      }
    );
    expect(events.filter(isPower)).toHaveLength(1);
    expect(lost[1]).toBe(0);
    expect(lost[0]).toBeGreaterThanOrEqual(Math.min(dmg, 250) - 1e-6);
    sim.step([]);
    expect(sim.curr.trucks[1].vel.z).toBeGreaterThan(
      mammothTruck.stampede.targetSpeed * 0.8
    );
    sim.dispose();
  });

  it("gives the damage of a crush back", async () => {
    const above = await createPair(junkburnerTruck, { y: 9, z: 30 });
    const { trucks } = above.curr;
    let crushed = false;
    for (let i = 0; i < seconds(3) && !crushed; i++) {
      trucks[1].powerTicks = 5;
      above.step([]);
      crushed = above.events.some((e) => e.t === "hit" && e.crush);
    }
    expect(crushed).toBe(true);
    expect(trucks[1].hp).toBe(trucks[1].maxHp);
    expect(trucks[0].hp).toBeLessThan(trucks[0].maxHp);
    above.dispose();
  });

  it("continues at a stun", async () => {
    const sim = await createPair();
    const nomad = sim.curr.trucks[1];
    nomad.stunTicks = 30;
    nomad.powerTicks = 100;
    sim.step([]);
    expect(nomad.powerTicks).toBe(99);
    sim.dispose();
  });

  it("gives the same state for the same commands", async () => {
    const run = async (): Promise<Uint8Array> => {
      const sim = await createPair();
      for (let i = 0; i < seconds(5); i++) {
        sim.step([
          createCommand({ throttle: 1 }),
          createCommand({ entity: 2, power: i > 60, throttle: 1 }),
        ]);
      }
      const material = hashMaterial(sim);
      sim.dispose();
      return material;
    };
    expect(await run()).toEqual(await run());
  });
});
