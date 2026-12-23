import { describe, expect, it, vi } from "vitest";

import { FixedStepClock } from "./fixed-step-clock";

describe("FixedStepClock", () => {
  it("does no step on the first frame", () => {
    const onStep = vi.fn();

    expect(new FixedStepClock().advance(5000, onStep)).toBe(0);
    expect(onStep).not.toHaveBeenCalled();
  });

  it("keeps the remaining time as the interpolation factor", () => {
    const onStep = vi.fn();
    const clock = new FixedStepClock();
    clock.advance(0, onStep);

    const alpha = clock.advance(25, onStep);

    expect(onStep).toHaveBeenCalledTimes(1);
    expect(alpha).toBeCloseTo(0.5);
  });

  it("limits the number of steps after a long pause", () => {
    const onStep = vi.fn();
    const clock = new FixedStepClock();
    clock.advance(0, onStep);

    clock.advance(60_000, onStep);

    expect(onStep.mock.calls.length).toBeLessThanOrEqual(15);
  });

  it("does no steps for the time of a hold", () => {
    const onStep = vi.fn();
    const clock = new FixedStepClock();
    clock.advance(0, onStep);
    const alpha = clock.advance(25, onStep);
    onStep.mockClear();

    expect(clock.hold()).toBe(alpha);
    expect(clock.advance(60_000, onStep)).toBe(alpha);
    expect(onStep).not.toHaveBeenCalled();
  });
});
