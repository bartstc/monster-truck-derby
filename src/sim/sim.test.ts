import { describe, expect, it } from "vitest";

import aiData from "@/data/ai.json";
import junkyard from "@/data/arenas/junkyard.json";
import combatData from "@/data/combat.json";
import truckData from "@/data/trucks/junkburner.json";
import {
  createCommand,
  createDrive,
  createFlatArena,
  hold,
  seconds,
} from "@/test-lib/run-sim";

import { Bots } from "./ai/bots";
import { hashBytes } from "./serialize/hash-bytes";
import { Sim } from "./sim";

const RAMP = {
  x: 0,
  z: 30,
  yawRad: 0,
  width: 8,
  length: 9,
  height: 2.4,
};

describe("Sim", () => {
  it.each([
    ["+X", Math.PI / 2],
    ["-X", -Math.PI / 2],
    ["+Z", 0],
    ["-Z", Math.PI],
  ])("keeps a truck with full boost in the arena at %s", async (_n, yawRad) => {
    const sim = await createDrive({ yawRad }, { halfSize: 50 });

    const { pos } = hold(sim, seconds(8), { throttle: 1, boost: true });

    expect(Math.max(Math.abs(pos.x), Math.abs(pos.z))).toBeLessThan(50);
    expect(pos.y).toBeGreaterThan(0);
    sim.dispose();
  });

  it("jumps from a ramp, lands on the wheels and bounces", async () => {
    const sim = await createDrive({}, { ramps: [RAMP] });
    const keys = { throttle: 1 };

    const jump = hold(
      sim,
      seconds(6),
      keys,
      (t) => t.pos.y > 3 && t.wheels.every((wheel) => !wheel.contact)
    );
    expect(jump.pos.y).toBeGreaterThan(3);

    const landing = hold(sim, seconds(3), keys, (t) => t.wheels[2].contact);
    let shortest = landing.wheels[2].suspensionLength;
    hold(sim, seconds(0.5), keys, (t) => {
      shortest = Math.min(shortest, t.wheels[2].suspensionLength);
      return false;
    });
    expect(shortest).toBeLessThan(truckData.suspension.restLength - 0.25);

    const { rot } = hold(sim, seconds(2), keys);
    expect(1 - 2 * (rot.x * rot.x + rot.z * rot.z)).toBeGreaterThan(0.9);
    sim.dispose();
  });

  it("stops a tire at the side of a ramp", async () => {
    const sim = await createDrive({ x: 6.5, z: 24 }, { ramps: [RAMP] });
    const side = RAMP.x + RAMP.width / 2;
    let gap = Infinity;

    hold(sim, seconds(4), { throttle: 0.5, steer: 0.2 }, ({ pos, rot }) => {
      const { x, y, z, w } = rot;
      // The outer side of the right rear tire
      const outer = -truckData.body.wheelX - truckData.body.wheelWidth / 2;
      const rear = -truckData.body.wheelZ;
      const tireX =
        pos.x + outer * (1 - 2 * (y * y + z * z)) + rear * 2 * (x * z + w * y);
      const tireZ =
        pos.z + outer * 2 * (x * z - w * y) + rear * (1 - 2 * (x * x + y * y));
      if (tireZ > RAMP.z && tireZ < RAMP.z + RAMP.length / 2) {
        gap = Math.min(gap, tireX - side);
      }
      return false;
    });

    expect(gap).toBeGreaterThan(-0.1);
    expect(gap).toBeLessThan(0.3);
    sim.dispose();
  });

  it("drives two truck types, each with its own tuning and command", async () => {
    const slow = structuredClone(truckData);
    slow.engine.topSpeed = 8;
    const sim = await Sim.create({
      seed: 1,
      arena: createFlatArena(),
      combat: combatData,
      trucks: [
        {
          type: "junkburner",
          tuning: structuredClone(truckData),
          point: { x: 0, y: 1.4, z: 0, yawRad: 0 },
        },
        {
          type: "slow",
          tuning: slow,
          point: { x: 20, y: 1.4, z: 0, yawRad: 0 },
        },
      ],
    });
    const commands = [
      createCommand({ entity: 2, throttle: 1 }),
      createCommand({ entity: 1, throttle: 1 }),
    ];
    for (let i = 0; i < seconds(6); i++) sim.step(commands);

    const [first, second] = sim.curr.trucks;
    expect(first.speed).toBeGreaterThan(15);
    expect(second.type).toBe("slow");
    expect(second.speed).toBeGreaterThan(5);
    expect(second.speed).toBeLessThanOrEqual(8);
    sim.dispose();
  });

  it("ignores the commands until the start tick", async () => {
    const sim = await Sim.create({
      seed: 1,
      arena: createFlatArena(),
      combat: combatData,
      trucks: [
        {
          type: "junkburner",
          tuning: structuredClone(truckData),
          point: { x: 0, y: 1.4, z: 0, yawRad: 0 },
        },
      ],
      startTick: seconds(3),
    });

    const waiting = hold(sim, seconds(3), { throttle: 1 });
    expect(Math.abs(waiting.speed)).toBeLessThan(0.1);

    const driving = hold(sim, seconds(1), { throttle: 1 });
    expect(driving.speed).toBeGreaterThan(3);
    sim.dispose();
  });

  it("keeps the previous tick for the interpolation", async () => {
    const sim = await createDrive({ y: 5 });
    hold(sim, 10);
    const before = structuredClone(sim.curr);

    hold(sim, 1);

    expect(sim.prev).toEqual(before);
    expect(sim.curr.tick).toBe(11);
    expect(sim.curr.trucks[0].pos.y).toBeLessThan(before.trucks[0].pos.y);
    sim.dispose();
  });

  it("puts the player on its wheels at the spawn of the junkyard", async () => {
    const sim = await Sim.create({
      seed: 1,
      arena: structuredClone(junkyard),
      combat: combatData,
      trucks: [
        {
          type: "junkburner",
          tuning: structuredClone(truckData),
          point: junkyard.spawns[0],
        },
      ],
    });

    const truck = hold(sim, seconds(2));

    expect(truck.wheels.every((wheel) => wheel.contact)).toBe(true);
    expect(Math.abs(truck.speed)).toBeLessThan(0.1);
    sim.dispose();
  });
});

describe("save and restore", () => {
  it("a restored match continues with the same hash as the original", async () => {
    const { botMatchOptions, hashMaterial } =
      await import("@/test-lib/determinism");
    const commands = (tick: number) =>
      botMatchOptions(1).trucks.map((_, i) =>
        createCommand({
          entity: i + 1,
          throttle: 1,
          steer: ((tick + i * 7) % 120) / 60 - 1,
          power: tick % 300 === i,
        })
      );
    const original = await Sim.create(botMatchOptions(1));
    for (let tick = 0; tick < 600; tick++) original.step(commands(tick));
    const saved = original.save();
    const restored = await Sim.create(botMatchOptions(1), saved);
    for (let tick = 600; tick < 1200; tick++) {
      original.step(commands(tick));
      restored.step(commands(tick));
    }

    expect(hashMaterial(restored)).toEqual(hashMaterial(original));
    original.dispose();
    restored.dispose();
  }, 30_000);

  it("a sim and its bots go back in place and continue with the same hashes", async () => {
    const { botMatchOptions } = await import("@/test-lib/determinism");
    const options = botMatchOptions(3);
    const ids = options.trucks.map((_, i) => i + 1);
    const sim = await Sim.create(options);
    const bots = new Bots(aiData, options.arena, {
      seed: 3,
      ids,
      humans: [],
      difficulty: "normal",
      truckCount: ids.length,
    });
    const run = (count: number) => {
      for (let i = 0; i < count; i++) {
        bots.think(sim.curr, sim.events);
        sim.step(bots.commands);
      }
      // The events are not in the bytes, so the bots read them before the save.
      bots.think(sim.curr, sim.events);
      return [sim.hashOf(sim.save()), hashBytes(bots.save())];
    };

    for (const count of [13, 200, 31, 170, 59]) {
      run(count);
      const saved = sim.save();
      const savedBots = bots.save();
      const continueRun = () => {
        sim.step(bots.commands);
        return run(40);
      };
      const first = continueRun();
      sim.restore(saved);
      bots.restore(savedBots);

      expect(continueRun()).toEqual(first);
    }
    sim.dispose();
  }, 30_000);
});
