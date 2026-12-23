import { describe, expect, it } from "vitest";

import { createCommand } from "@/test-lib/run-sim";

import { addTouch, type TouchState } from "./touch-input";

const IDLE: TouchState = {
  active: true,
  steer: 0,
  brake: false,
  handbrake: false,
  boost: false,
  flip: false,
  power: false,
};

const read = (touch: Partial<TouchState>, keys = {}) => {
  const command = { ...createCommand(), throttle: 0, ...keys };
  addTouch(command, { ...IDLE, ...touch }, 0.1);
  return command;
};

describe("addTouch", () => {
  it.each([
    ["the throttle is on without a touch", {}, {}, 1],
    ["the brake overrides the throttle", { brake: true }, {}, -1],
    ["a brake key overrides the throttle", {}, { throttle: -1 }, -1],
    ["no controls change nothing", { active: false, brake: true }, {}, 0],
  ])("%s", (_, touch, keys, throttle) => {
    expect(read(touch, keys).throttle).toBe(throttle);
  });

  it("steers past the dead zone, up to the full range", () => {
    expect(read({ steer: 0.1 }).steer).toBe(0);
    expect(read({ steer: -1 }).steer).toBe(-1);
  });
});
