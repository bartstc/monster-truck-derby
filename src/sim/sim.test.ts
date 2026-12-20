import { describe, expect, it } from "vitest";

import junkyard from "@/data/arenas/junkyard.json";
import truckData from "@/data/trucks/default.json";
import {
  createCommand,
  createDrive,
  createFlatArena,
  hold,
  seconds,
} from "@/test-lib/run-sim";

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

  it("drives two truck types, each with its own tuning and command", async () => {
    const slow = structuredClone(truckData);
    slow.engine.topSpeed = 8;
    const sim = await Sim.create({
      arena: createFlatArena(),
      trucks: [
        {
          type: "default",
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
      arena: structuredClone(junkyard),
      trucks: [
        {
          type: "default",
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
