import { describe, expect, it } from "vitest";

import truckData from "@/data/trucks/junkburner.json";
import {
  createCommand,
  createDrive,
  createMatch,
  hold,
  seconds,
} from "@/test-lib/run-sim";

import { type Sim } from "../sim";
import { type TruckState } from "../types";

const { fullSend } = truckData;
const CHARGE = seconds(fullSend.chargeSeconds);
const LAUNCH = seconds(fullSend.launchSeconds);

const speedOf = ({ vel }: TruckState): number => Math.hypot(vel.x, vel.z);

/** Lets the truck come to rest on its wheels. */
const settle = (sim: Sim): Sim => {
  hold(sim, seconds(1.5));
  return sim;
};

const press = (sim: Sim): void => sim.step([createCommand({ power: true })]);

const upOf = ({ rot }: TruckState): number =>
  1 - 2 * (rot.x * rot.x + rot.z * rot.z);

describe("Full Send", () => {
  it("adds 16 m/s in 15 ticks after the charge", async () => {
    const sim = settle(await createDrive());
    press(sim);
    const truck = hold(sim, CHARGE - 1);
    expect(speedOf(truck)).toBeLessThan(0.5);

    hold(sim, LAUNCH);
    // The tires and the drag take a small part of the speed.
    expect(speedOf(truck)).toBeGreaterThan(fullSend.addedSpeed * 0.9);
    expect(speedOf(truck)).toBeLessThanOrEqual(fullSend.addedSpeed + 0.5);
    sim.dispose();
  });

  it("never goes above the speed limit, also with the boost", async () => {
    const sim = settle(await createDrive({ z: -300 }));
    const keys = { throttle: 1, boost: true };
    hold(sim, seconds(3), keys);
    sim.step([createCommand({ ...keys, power: true })]);
    let top = 0;
    hold(sim, seconds(2), keys, (truck) => {
      top = Math.max(top, speedOf(truck));
      return false;
    });
    expect(top).toBeGreaterThan(truckData.boost.topSpeed);
    expect(top).toBeLessThanOrEqual(fullSend.speedLimit + 0.01);
    sim.dispose();
  });

  it("loses the overspeed, and then the launch ends", async () => {
    const sim = settle(await createDrive({ z: -300 }));
    const keys = { throttle: 1 };
    hold(sim, seconds(4), keys);
    sim.step([createCommand({ ...keys, power: true })]);
    const truck = hold(sim, seconds(3), keys);
    expect(speedOf(truck)).toBeLessThan(truckData.engine.topSpeed + 0.5);
    expect(truck.launchX).toBe(0);
    expect(truck.launchZ).toBe(0);
    sim.dispose();
  });

  it("does not start in the air", async () => {
    const sim = await createDrive({ y: 8 });
    press(sim);
    const truck = hold(sim, 1);
    expect(truck.powerTicks).toBe(0);
    expect(truck.powerCooldownTicks).toBe(0);
    sim.dispose();
  });

  it.each(["stunTicks", "frozenTicks"] as const)(
    "stops the charge with half of the cooldown at %s",
    async (field) => {
      const sim = settle(await createDrive());
      press(sim);
      const truck = hold(sim, 5);
      truck[field] = seconds(0.5);
      hold(sim, 1);
      expect(truck.powerTicks).toBe(0);
      const cooldown = seconds(fullSend.stopCooldownSeconds);
      expect(truck.powerCooldownTicks).toBeGreaterThan(cooldown - 3);
      expect(truck.powerCooldownTicks).toBeLessThanOrEqual(cooldown);
      hold(sim, CHARGE + LAUNCH);
      expect(speedOf(truck)).toBeLessThan(0.5);
      sim.dispose();
    }
  );

  it("keeps the speed and the full cooldown at a stun after the launch", async () => {
    const sim = settle(await createDrive());
    press(sim);
    const truck = hold(sim, CHARGE + LAUNCH);
    const speed = speedOf(truck);
    truck.stunTicks = seconds(0.5);
    hold(sim, 3);
    expect(speedOf(truck)).toBeGreaterThan(speed * 0.8);
    expect(truck.powerCooldownTicks).toBeGreaterThan(
      seconds(fullSend.stopCooldownSeconds)
    );
    sim.dispose();
  });

  it("pushes in a horizontal direction on a ramp", async () => {
    const ramp = { x: 0, z: 30, yawRad: 0, width: 8, length: 9, height: 2.4 };
    const sim = await createDrive({ z: 0 }, { ramps: [ramp] });
    hold(sim, seconds(6), { throttle: 0.6 }, (truck) => truck.pos.z > 24);
    press(sim);
    const truck = hold(sim, CHARGE + 1);
    expect(Math.hypot(truck.launchX, truck.launchZ)).toBeCloseTo(1, 5);
    expect(truck.launchZ).toBeGreaterThan(0.95);
    sim.dispose();
  });

  it("gives the same state in two runs", async () => {
    const run = async () => {
      const sim = settle(await createDrive());
      press(sim);
      const { pos, vel } = hold(sim, seconds(2), { throttle: 1, steer: 0.3 });
      const result = [pos.x, pos.y, pos.z, vel.x, vel.y, vel.z];
      sim.dispose();
      return result;
    };
    expect(await run()).toEqual(await run());
  });

  it("does not turn over in 100 launches", async () => {
    let flips = 0;
    for (let i = 0; i < 100; i++) {
      const steer = (i % 11) / 5 - 1;
      const sim = await createDrive({ z: -200 });
      const keys = { throttle: 1, steer: i % 2 ? steer : 0 };
      hold(sim, seconds(0.5 + (i % 10) * 0.2), keys);
      sim.step([createCommand({ ...keys, steer, power: true })]);
      const truck = hold(sim, seconds(1.5), { throttle: 1, steer });
      if (upOf(truck) < 0.5) flips += 1;
      sim.dispose();
    }
    expect(flips).toBe(0);
  });

  it.each([
    ["head-on", Math.PI, 80],
    ["side", Math.PI / 2, 40],
  ])(
    "does not pass through a truck at full speed (%s)",
    async (_name, yawRad, closing) => {
      const sim = await createMatch([{ z: -90 }, { z: 90, yawRad }]);
      const [a, b] = sim.curr.trucks;
      const keys = { throttle: 1, boost: true };
      const both = yawRad === Math.PI;
      const step = (power: boolean) =>
        sim.step([
          createCommand({ ...keys, power }),
          createCommand(both ? { entity: b.id, ...keys, power } : {}),
        ]);
      const reach = both ? 60 : 30;
      while (b.pos.z - a.pos.z > reach) step(false);
      let fastest = 0;
      for (let i = 0; i < seconds(3); i++) {
        step(i === 0);
        fastest = Math.max(fastest, a.vel.z - b.vel.z);
        expect(a.pos.z).toBeLessThan(b.pos.z);
        expect(a.pos.y).toBeGreaterThan(0);
        expect(Math.max(a.pos.y, b.pos.y)).toBeLessThan(12);
      }
      expect(fastest).toBeGreaterThan(closing);
      sim.dispose();
    }
  );

  it("does not pass through a wall", async () => {
    const sim = await createDrive({ z: 10 }, { halfSize: 50 });
    hold(sim, seconds(1));
    press(sim);
    const truck = hold(sim, seconds(3), { throttle: 1, boost: true });
    expect(truck.pos.z).toBeLessThan(50);
    expect(truck.pos.y).toBeGreaterThan(0);
    sim.dispose();
  });
});
