import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import renderData from "@/data/render.json";
import truckData from "@/data/trucks/junkburner.json";
import { createTruckState } from "@/sim/vehicle/truck";

import { ExhaustSmoke, MAX_PUFFS } from "./exhaust-smoke";

const PIPE = new Vector3(0.5, -0.2, -2.6);
const tuning = renderData.exhaustSmoke;

const createTruck = (id: number) =>
  createTruckState(id, {
    type: "junkburner",
    tuning: truckData,
    point: { x: 0, y: 1, z: 0, yawRad: 0 },
  });
const createSmoke = () => new ExhaustSmoke("#ffffff", "#000000", tuning);

describe("ExhaustSmoke", () => {
  it("adds a puff at each pipe, and removes it after its life", () => {
    const smoke = createSmoke();

    smoke.emit(createTruck(1), PIPE, 0);
    smoke.update(0);
    expect(smoke.object.count).toBe(2);

    smoke.update(tuning.lifeSeconds);
    expect(smoke.object.count).toBe(0);
    smoke.dispose();
  });

  it("makes no smoke during the boost", () => {
    const smoke = createSmoke();

    smoke.emit({ ...createTruck(1), boostActive: true }, PIPE, 0);
    smoke.update(0);

    expect(smoke.object.count).toBe(0);
    smoke.dispose();
  });

  it("has sufficient puffs for 8 trucks", () => {
    const smoke = createSmoke();
    const trucks = Array.from({ length: 8 }, (_, i) => createTruck(i + 1));

    let most = 0;
    for (let tick = 0; tick < 180; tick++) {
      for (const truck of trucks) smoke.emit(truck, PIPE, tick);
      smoke.update(tick / 60);
      most = Math.max(most, smoke.object.count);
    }

    expect(most).toBeGreaterThan(16);
    expect(most).toBeLessThan(MAX_PUFFS);
    smoke.dispose();
  });
});
