import { describe, expect, it } from "vitest";

import truckSoundsData from "@/data/truck-sounds.json";
import { type TruckState } from "@/sim/types";

import { tireSlip } from "./tire-slip";

const truck = (
  vel: { x: number; y: number; z: number },
  overrides: Partial<TruckState> = {}
): TruckState =>
  ({
    vel,
    // No rotation: the side axis is world X.
    rot: { x: 0, y: 0, z: 0, w: 1 },
    brakeLights: false,
    wheels: Array.from({ length: 4 }, () => ({ contact: true })),
    ...overrides,
  }) as unknown as TruckState;

const squeal = truckSoundsData.slip;

describe("tireSlip", () => {
  it("is silent while the truck drives straight", () => {
    expect(tireSlip(truck({ x: 0, y: 0, z: 20 }), false, squeal)).toBe(0);
  });

  it("is a full slide with a large sideways speed", () => {
    expect(tireSlip(truck({ x: 12, y: 0, z: 12 }), false, squeal)).toBe(1);
  });

  it("is silent below the minimum speed", () => {
    expect(tireSlip(truck({ x: 2, y: 0, z: 0 }), true, squeal)).toBe(0);
  });

  it("squeals with the handbrake at speed", () => {
    expect(tireSlip(truck({ x: 0, y: 0, z: 15 }), true, squeal)).toBe(
      squeal.handbrakeShare
    );
  });

  it("is silent in the air", () => {
    const air = truck({ x: 12, y: 0, z: 12 }, {
      wheels: Array.from({ length: 4 }, () => ({ contact: false })),
    } as never);
    expect(tireSlip(air, false, squeal)).toBe(0);
  });
});
