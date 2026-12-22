import { describe, expect, it } from "vitest";

import truckData from "@/data/trucks/junkburner.json";
import { type TruckState } from "@/sim/types";
import { createDrive, hold, seconds } from "@/test-lib/run-sim";

/** Angle between the heading and the movement on the floor, 0..π. */
const slideAngle = ({ rot, vel }: TruckState): number => {
  const x = 2 * (rot.x * rot.z + rot.w * rot.y);
  const z = 1 - 2 * (rot.x * rot.x + rot.y * rot.y);
  const size = Math.hypot(x, z) * Math.hypot(vel.x, vel.z);
  return Math.acos(Math.min(1, (x * vel.x + z * vel.z) / size));
};

describe("driveTruck", () => {
  it("accelerates forward and stays below the top speed", async () => {
    const sim = await createDrive();

    const truck = hold(sim, seconds(10), { throttle: 1 });

    expect(truck.pos.z).toBeGreaterThan(50);
    expect(truck.speed).toBeGreaterThan(truckData.engine.topSpeed * 0.9);
    expect(truck.speed).toBeLessThanOrEqual(truckData.engine.topSpeed);
    sim.dispose();
  });

  it("brakes with the opposite throttle, and then reverses", async () => {
    const sim = await createDrive();
    hold(sim, seconds(10), { throttle: 1 }, (t) => t.speed > 20);

    const braked = hold(sim, seconds(3), { throttle: -1 }, (t) => t.speed < 0);
    expect(braked.speed).toBeLessThan(0);

    const reversed = hold(sim, seconds(5), { throttle: -1 });
    expect(reversed.speed).toBeLessThan(-5);
    expect(reversed.speed).toBeGreaterThanOrEqual(
      -truckData.engine.reverseTopSpeed
    );
    sim.dispose();
  });

  it("brakes with the handbrake, also when the player holds the throttle", async () => {
    const sim = await createDrive();
    hold(sim, seconds(10), { throttle: 1 }, (t) => t.speed > 20);

    const truck = hold(sim, seconds(3), { throttle: 1, handbrake: true });

    expect(Math.abs(truck.speed)).toBeLessThan(0.5);
    sim.dispose();
  });

  it("shows the brake lights only when the truck brakes", async () => {
    const sim = await createDrive();

    expect(hold(sim, seconds(2), { throttle: 1 }).brakeLights).toBe(false);
    expect(hold(sim, 1, { handbrake: true }).brakeLights).toBe(true);
    expect(hold(sim, 1).brakeLights).toBe(false);
    expect(hold(sim, 1, { throttle: -1 }).brakeLights).toBe(true);

    const reverse = hold(
      sim,
      seconds(5),
      { throttle: -1 },
      (t) => t.speed < -3
    );
    expect(reverse.speed).toBeLessThan(-3);
    expect(reverse.brakeLights).toBe(false);
    // The truck rolls to the rear, so a forward throttle brakes.
    expect(hold(sim, 1, { throttle: 1 }).brakeLights).toBe(true);
    sim.dispose();
  });

  it("stops without a throttle", async () => {
    const sim = await createDrive();
    hold(sim, seconds(5), { throttle: 1 }, (t) => t.speed > 5);

    const truck = hold(sim, seconds(30), {}, (t) => Math.abs(t.speed) < 0.1);

    expect(Math.abs(truck.speed)).toBeLessThan(0.1);
    sim.dispose();
  });

  // The truck looks to +Z, so its right side is -X.
  it.each([
    ["right", 1, -1],
    ["left", -1, 1],
  ])("turns to its own %s", async (_side, steer, directionX) => {
    const sim = await createDrive();
    hold(sim, seconds(5), { throttle: 1 }, (t) => t.speed > 10);

    const truck = hold(sim, seconds(0.5), { throttle: 1, steer });

    expect(truck.vel.x * directionX).toBeGreaterThan(1);
    sim.dispose();
  });

  it("steers less at high speed", async () => {
    const sim = await createDrive();
    const slow = hold(sim, seconds(1), { steer: 1 }).wheels[0].steerRad;
    hold(sim, seconds(10), { throttle: 1 }, (t) => t.speed > 22);

    const fast = hold(sim, seconds(0.5), { throttle: 1, steer: 1 }).wheels[0]
      .steerRad;

    expect(Math.abs(fast)).toBeLessThan(Math.abs(slow) * 0.9);
    sim.dispose();
  });

  it.each([
    ["the handbrake", { throttle: 1, handbrake: true }],
    ["the opposite throttle", { throttle: -1 }],
  ])("drifts with %s and steer, and does not spin", async (_name, keys) => {
    const sim = await createDrive();
    hold(sim, seconds(10), { throttle: 1 }, (t) => t.speed > 22);

    let largest = 0;
    const truck = hold(sim, seconds(1), { ...keys, steer: 1 }, (t) => {
      largest = Math.max(largest, slideAngle(t));
      return false;
    });

    expect(largest).toBeGreaterThan(0.6);
    expect(largest).toBeLessThan(1.2);
    expect(Math.hypot(truck.vel.x, truck.vel.z)).toBeGreaterThan(7);
    sim.dispose();
  });

  it("slides a little in a full turn, and keeps its speed", async () => {
    const sim = await createDrive();
    hold(sim, seconds(10), { throttle: 1 }, (t) => t.speed > 22);

    const truck = hold(sim, seconds(2), { throttle: 1, steer: 1 });

    expect(slideAngle(truck)).toBeGreaterThan(0.2);
    expect(slideAngle(truck)).toBeLessThan(0.5);
    const speed = Math.hypot(truck.vel.x, truck.vel.z);
    expect(speed).toBeGreaterThan(19);
    expect(speed).toBeLessThan(26);
    sim.dispose();
  });

  it("slides with the handbrake, and gets the grip back", async () => {
    const turn = { throttle: 1, steer: 1 };
    const sim = await createDrive();
    const fast = (t: TruckState) => t.speed > 20;

    hold(sim, seconds(10), { throttle: 1 }, fast);
    const grip = slideAngle(hold(sim, seconds(0.75), turn));
    hold(sim, seconds(10), { throttle: 1 }, fast);
    const slide = slideAngle(
      hold(sim, seconds(0.75), { ...turn, handbrake: true })
    );
    const after = slideAngle(hold(sim, seconds(2), { throttle: 1 }));

    expect(slide).toBeGreaterThan(grip * 2);
    expect(after).toBeLessThan(0.1);
    sim.dispose();
  });
});
