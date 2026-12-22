import { describe, expect, it } from "vitest";

import obstacles from "@/data/obstacles.json";
import { createDrive, hold, seconds } from "@/test-lib/run-sim";

const at = (type: string, z: number) => ({ type, x: 0, z, yawRad: 0 });

describe("obstacles", () => {
  it("crushes a car when the truck drives onto it", async () => {
    const sim = await createDrive(
      {},
      { movables: [{ ...at("car", 22), yawRad: Math.PI / 2 }] }
    );

    hold(sim, seconds(4), { throttle: 1, boost: true });

    expect(sim.curr.movables[0].crushed).toBe(true);
    sim.dispose();
  });

  it("does not crush a car that nothing touches", async () => {
    const sim = await createDrive({}, { movables: [at("car", -15)] });

    hold(sim, seconds(2), { throttle: 1 });

    const [car] = sim.curr.movables;
    expect(car.crushed).toBe(false);
    expect(car.pos.z).toBeCloseTo(-15, 1);
    sim.dispose();
  });

  it.each(["barrel", "tires", "cart"])("pushes %s away", async (type) => {
    const sim = await createDrive({}, { movables: [at(type, 15)] });

    const truck = hold(sim, seconds(2.5), { throttle: 1 });

    const { pos } = sim.curr.movables[0];
    expect(Math.hypot(pos.x, pos.z - 15)).toBeGreaterThan(2);
    expect(truck.pos.z).toBeGreaterThan(12);
    expect(truck.hp).toBe(truck.maxHp);
    sim.dispose();
  });

  it("damages a truck below the crusher one time in each period", async () => {
    const { openSeconds, fallSeconds, damage } = obstacles.crusher;
    const sim = await createDrive(
      {},
      { crusher: { x: 0, z: 0, halfWidth: 3, halfLength: 2.5 } }
    );

    const before = hold(sim, seconds(openSeconds), {}).hp;
    const after = hold(sim, seconds(fallSeconds + 0.5), {}).hp;

    expect(before - after).toBe(damage);
    sim.dispose();
  });
});
