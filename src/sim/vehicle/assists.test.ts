import { describe, expect, it } from "vitest";

import truckData from "@/data/trucks/default.json";
import { type TruckState } from "@/sim/types";
import {
  createDrive,
  createFlatArena,
  hold,
  seconds,
} from "@/test-lib/run-sim";

const upY = ({ rot }: TruckState): number =>
  1 - 2 * (rot.x * rot.x + rot.z * rot.z);
const noseY = ({ rot }: TruckState): number =>
  2 * (rot.y * rot.z - rot.w * rot.x);
const ROOF = { y: 0.6, rollRad: Math.PI };

describe("applyAssists", () => {
  it("drives faster with boost until the meter is empty, and then fills it", async () => {
    const sim = await createDrive();
    hold(sim, seconds(8), { throttle: 1 });
    const keys = { throttle: 1, boost: true };

    const boosted = hold(sim, seconds(2), keys);
    expect(boosted.speed).toBeGreaterThan(truckData.engine.topSpeed);
    expect(boosted.boostMeter).toBeLessThan(0.5);

    const empty = hold(sim, seconds(5), keys, (t) => !t.boostActive);
    expect(empty.boostMeter).toBeLessThan(0.01);

    // The held key does not start the boost again.
    const filled = hold(sim, seconds(3), keys);
    expect(filled.boostActive).toBe(false);
    expect(filled.boostMeter).toBeGreaterThan(0.2);
    sim.dispose();
  });

  it("gives the start impulse only after the restart time", async () => {
    const sim = await createDrive();
    hold(sim, seconds(1));
    hold(sim, 1, { boost: true });
    hold(sim, 1);

    const before = sim.curr.trucks[0].speed;
    const after = hold(sim, 1, { boost: true }).speed;

    expect(before).toBeGreaterThan(truckData.boost.startSpeedIncrease * 0.8);
    expect(after).toBeLessThanOrEqual(before);
    sim.dispose();
  });

  it.each([
    ["lifts the nose with forward throttle", 1],
    ["lowers the nose with backward throttle", -1],
  ])("%s in the air", async (_name, throttle) => {
    const sim = await createDrive({ y: 12 });

    const truck = hold(sim, seconds(0.7), { throttle });

    expect(noseY(truck) * throttle).toBeGreaterThan(0.05);
    sim.dispose();
  });

  it("turns to the right in the air", async () => {
    const sim = await createDrive({ y: 12 });

    const truck = hold(sim, seconds(0.7), { steer: 1 });

    expect(truck.angVel.y).toBeLessThan(-0.1);
    sim.dispose();
  });

  it("turns weakly toward upright in the air", async () => {
    const sim = await createDrive({ y: 12, rollRad: 0.5 });
    const before = upY(sim.curr.trucks[0]);

    expect(upY(hold(sim, seconds(0.7)))).toBeGreaterThan(before + 0.01);
    sim.dispose();
  });

  it("turns a truck over that lies on its roof for the wait time", async () => {
    const sim = await createDrive(ROOF);

    expect(upY(hold(sim, seconds(1.4)))).toBeLessThan(0.3);

    const truck = hold(sim, seconds(2));
    expect(upY(truck)).toBeGreaterThan(0.95);
    expect(truck.wheels.every((wheel) => wheel.contact)).toBe(true);
    sim.dispose();
  });

  it("gets from its side to its wheels", async () => {
    const sim = await createDrive({ y: 1.2, rollRad: Math.PI / 2 });

    const truck = hold(sim, seconds(3.5));

    expect(upY(truck)).toBeGreaterThan(0.95);
    expect(truck.wheels.every((wheel) => wheel.contact)).toBe(true);
    sim.dispose();
  });

  it("keeps the heading when it turns the truck over", async () => {
    const sim = await createDrive({ ...ROOF, yawRad: 1 });

    const { rot } = hold(sim, seconds(3.5));

    const x = 2 * (rot.x * rot.z + rot.w * rot.y);
    const z = 1 - 2 * (rot.x * rot.x + rot.y * rot.y);
    expect(Math.atan2(x, z)).toBeCloseTo(1, 1);
    sim.dispose();
  });

  it("flips at once on command, and then waits for the cooldown", async () => {
    const sim = await createDrive(ROOF);
    hold(sim, seconds(0.2));

    expect(hold(sim, 1, { flip: true }).selfRightPhase).toBe("righting");

    hold(sim, seconds(2));
    expect(hold(sim, 1, { flip: true }).selfRightPhase).toBe("idle");
    hold(sim, seconds(1));
    expect(hold(sim, 1, { flip: true }).selfRightPhase).toBe("righting");
    sim.dispose();
  });

  it("stays in the arena when it turns over at a wall", async () => {
    const { halfSize } = createFlatArena();
    // The nose points at the wall, and the roof is on the floor.
    const sim = await createDrive({ ...ROOF, z: halfSize - 2 });

    const truck = hold(sim, seconds(4));

    expect(upY(truck)).toBeGreaterThan(0.95);
    expect(truck.pos.z).toBeLessThan(halfSize);
    sim.dispose();
  });
});
