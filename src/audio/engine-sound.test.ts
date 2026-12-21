import { describe, expect, it } from "vitest";

import { createDrive, hold, seconds } from "@/test-lib/run-sim";

import {
  engineRpm,
  type EngineMixTuning,
  rearWheelSpeed,
} from "./engine-sound";

const TUNING: EngineMixTuning = {
  volume: 1,
  idleRpm: 1000,
  redlineRpm: 5000,
  gearShare: 0.3,
  gearDropShare: 0.5,
  gearRecoverShare: 0.1,
  idleLoudness: 0.5,
  idleCutoffHz: 200,
  throttleCutoffHz: 1000,
  noiseShare: 0.5,
  noiseHz: 1800,
  subShare: 0.3,
  whineShare: 0.03,
  whineRatio: 40,
  throttleRpm: 500,
  lopeDepth: 0.4,
  lopeRatio: 0.25,
  crackleShare: 0.5,
  rumbleShare: 0.5,
  limiterDepth: 0.5,
  limiterHz: 16,
  idleDrive: 1,
  throttleDrive: 2,
  bodyHz: 90,
  bodyDb: 6,
  growlHz: 240,
  growlDb: 6,
  rpmSmoothingSeconds: 0.1,
  smoothingSeconds: 0.05,
};

describe("engineRpm", () => {
  it.each([
    ["idles when the truck stands", 0, 1000],
    ["rises with the speed in the first gear", 10, 1400],
    ["follows the speed in reverse too", -10, 1400],
    ["falls after a gear change", 30.001, 1600],
    ["recovers before the next gear change", 50, 3000],
    ["stays at the limit above the maximum speed", 200, 5000],
  ])("%s", (_name, speed, rpm) => {
    expect(engineRpm(speed, 100, TUNING)).toBeCloseTo(rpm, 0);
  });
});

describe("rearWheelSpeed", () => {
  it("is near the speed of a truck that drives straight on", async () => {
    const sim = await createDrive();
    const truck = hold(sim, seconds(3), { throttle: 1 });

    const speed = rearWheelSpeed(sim.prev.trucks[0], truck, 0.8);

    expect(truck.speed).toBeGreaterThan(15);
    expect(Math.abs(speed - truck.speed)).toBeLessThan(1);
    sim.dispose();
  });
});
