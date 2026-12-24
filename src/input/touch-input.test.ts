import { describe, expect, it } from "vitest";

import { createCommand } from "@/test-lib/run-sim";

import { addTouch, type TouchState } from "./touch-input";

const IDLE: TouchState = {
  steerPlace: 0,
  gas: false,
  brake: false,
  boost: false,
  flip: false,
  power: false,
};

const TUNING = { steerMin: 0.2, steerFullAt: 0.5 };

const read = (touch: Partial<TouchState>, keys = {}) => {
  const command = { ...createCommand(), throttle: 0, ...keys };
  addTouch(command, { ...IDLE, ...touch }, TUNING);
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
    ["the left end steers fully left", { steerPlace: -1 }, {}, -1],
    ["the right end steers fully right", { steerPlace: 1 }, {}, 1],
    ["a touch near the middle steers a little", { steerPlace: 0.25 }, {}, 0.6],
    [
      "a touch overrides the steer of a key",
      { steerPlace: -1 },
      { steer: 1 },
      -1,
    ],
    ["no touch keeps the steer of a key", {}, { steer: 1 }, 1],
  ])("%s", (_, touch, keys, steer) => {
    expect(read(touch, { steer: 0, ...keys }).steer).toBeCloseTo(steer);
  });
});
