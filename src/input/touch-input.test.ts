import { describe, expect, it } from "vitest";

import { createCommand } from "@/test-lib/run-sim";

import { addTouch, type TouchState } from "./touch-input";

const IDLE: TouchState = {
  left: false,
  right: false,
  gas: false,
  brake: false,
  boost: false,
  flip: false,
  power: false,
};

const read = (touch: Partial<TouchState>, keys = {}) => {
  const command = { ...createCommand(), throttle: 0, ...keys };
  addTouch(command, { ...IDLE, ...touch });
  return command;
};

describe("addTouch", () => {
  it.each([
    ["the truck stays without a touch", {}, {}, 0],
    ["the gas drives forward", { gas: true }, {}, 1],
    ["the nitro holds the gas", { boost: true }, {}, 1],
    ["the brake overrides the gas", { gas: true, brake: true }, {}, -1],
    ["no touch keeps the throttle of a key", {}, { throttle: -1 }, -1],
  ])("%s", (_, touch, keys, throttle) => {
    expect(read(touch, keys).throttle).toBe(throttle);
  });

  it.each([
    ["the left arrow steers left", { left: true }, {}, -1],
    ["the right arrow steers right", { right: true }, {}, 1],
    ["both arrows cancel", { left: true, right: true }, {}, 0],
    ["no arrow keeps the steer of a key", {}, { steer: 1 }, 1],
  ])("%s", (_, touch, keys, steer) => {
    expect(read(touch, { steer: 0, ...keys }).steer).toBe(steer);
  });
});
