import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { ART_BORDER, ART_H, ART_W } from "./art-resolution";
import { FollowCamera } from "./follow-camera";

const TUNING = {
  viewHeight: 27,
  fastViewHeight: 30,
  fastSpeed: 20,
  zoomRatePerSecond: 1.2,
  pitchDeg: 37,
  yawDeg: 45,
  distance: 100,
  followRatePerSecond: 6,
  lookAheadSeconds: 0.5,
  impactZoomShare: 0.12,
  impactZoomInSeconds: 0.08,
  impactZoomOutSeconds: 0.4,
  impactShakePixels: 3,
  impactShakeSeconds: 0.3,
  largeHitDamage: 120,
  hitstopSeconds: 0.07,
  explosionShakeMeters: 20,
  kickZoomShare: 0.04,
  kickInSeconds: 0.08,
  kickHoldSeconds: 0.17,
  kickBackSeconds: 0.4,
};
const STILL = { x: 0, y: 0, z: 0 };
const LANDMARK = { x: 1.23, y: 0.4, z: -2.1 };

/** The position of the landmark in the render target, in art pixels. */
const landmarkPixel = ({ camera }: FollowCamera) => {
  camera.updateMatrixWorld();
  const { x, y } = new Vector3().copy(LANDMARK).project(camera);
  return {
    x: ((x + 1) / 2) * (ART_W + ART_BORDER * 2),
    y: ((y + 1) / 2) * (ART_H + ART_BORDER * 2),
  };
};

const cutTo = (x: number, z: number, pixelated = true) => {
  const follow = new FollowCamera(TUNING);
  follow.update({ x, y: 0, z }, STILL, 0, pixelated);
  return follow;
};

/** Distance to the nearest whole number. */
const offGrid = (value: number) => Math.abs(value - Math.round(value));

describe("FollowCamera", () => {
  it.each([
    [0.013, 0],
    [0.04, -0.07],
    [3.337, 8.123],
    [-41.9, 27.71],
  ])("moves static geometry by whole art pixels at (%f, %f)", (x, z) => {
    const start = landmarkPixel(cutTo(0, 0));
    const moved = landmarkPixel(cutTo(x, z));

    expect(offGrid(moved.x - start.x)).toBeLessThan(1e-3);
    expect(offGrid(moved.y - start.y)).toBeLessThan(1e-3);
  });

  it("reports the removed movement, so that the picture moves smoothly", () => {
    const path = [0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.12].map((x) => {
      const follow = cutTo(x, 0);
      expect(Math.abs(follow.snapError.x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(follow.snapError.y)).toBeLessThanOrEqual(0.5);
      return landmarkPixel(follow).x - follow.snapError.x;
    });

    const steps = path.slice(1).map((x, i) => x - path[i]);
    // 0.02 m along X is 0.1414 art pixels at a yaw of 45 degrees, with 0.1 m for each art pixel.
    for (const step of steps) expect(step).toBeCloseTo(-0.1414, 3);
  });

  it("does not snap without the pixel pipeline", () => {
    const follow = cutTo(0.02, 0, false);

    expect(follow.snapError.length()).toBe(0);
    expect(follow.camera.top).toBeCloseTo(TUNING.viewHeight / 2);
  });

  it("follows smoothly, and jumps to the truck only after a cut", () => {
    const follow = cutTo(0, 0);
    const start = follow.camera.position.x;

    follow.update({ x: 10, y: 0, z: 0 }, STILL, 1 / 60, true);
    const followed = follow.camera.position.x - start;
    expect(followed).toBeGreaterThan(0.5);
    expect(followed).toBeLessThan(2);

    follow.cut();
    follow.update({ x: 10, y: 0, z: 0 }, STILL, 1 / 60, true);
    expect(Math.abs(follow.camera.position.x - start - 10)).toBeLessThan(0.2);
  });

  it("shows more of the arena at a high speed, and then rests", () => {
    const follow = cutTo(0, 0, false);
    const drive = (speed: number, frames: number) => {
      for (let i = 0; i < frames; i++) {
        follow.update(STILL, { x: 0, y: 0, z: speed }, 1 / 60, false);
      }
      return follow.camera.top * 2;
    };

    expect(drive(20, 1)).toBeLessThan(27.1);
    expect(drive(20, 600)).toBeCloseTo(30, 10);
    // A small change of the speed does not move the view.
    expect(drive(19.8, 60)).toBeCloseTo(30, 10);
    expect(drive(0, 600)).toBeCloseTo(27, 10);
  });

  it("moves the truck from the center by whole art pixels", () => {
    const [centered, moved] = [0, 1].map((share) => {
      const camera = new FollowCamera({
        ...TUNING,
        truckLeftPixels: 80 * share,
        truckUpPixels: 20 * share,
      });
      camera.update(STILL, STILL, 0, true);
      return landmarkPixel(camera);
    });
    expect(centered.x - moved.x).toBeCloseTo(80);
    expect(Math.abs(centered.y - moved.y)).toBeCloseTo(20);
  });
});
