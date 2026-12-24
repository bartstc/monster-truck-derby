import { describe, expect, it } from "vitest";

import { createCommand } from "@/test-lib/run-sim";

import { addTouch, type TouchState } from "./touch-input";

const IDLE: TouchState = {
  steer: 0,
  gas: false,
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
    ["the truck stays without a touch", {}, {}, 0],
    ["the gas drives forward", { gas: true }, {}, 1],
    ["the nitro holds the gas", { boost: true }, {}, 1],
    ["the drift holds the gas", { handbrake: true }, {}, 1],
    ["the brake overrides the gas", { gas: true, brake: true }, {}, -1],
    ["no touch keeps the throttle of a key", {}, { throttle: -1 }, -1],
  ])("%s", (_, touch, keys, throttle) => {
    expect(read(touch, keys).throttle).toBe(throttle);
  });

  it("steers past the dead zone, up to the full range", () => {
    expect(read({ steer: 0.1 }).steer).toBe(0);
    expect(read({ steer: -1 }).steer).toBe(-1);
  });
});
