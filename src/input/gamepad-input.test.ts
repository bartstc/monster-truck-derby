import { afterEach, describe, expect, it, vi } from "vitest";

import tuning from "@/data/gamepad.json";
import { createCommand } from "@/test-lib/run-sim";

import { GamepadInput } from "./gamepad-input";

const { buttons } = tuning;

const connect = (steer: number, values: Record<number, number> = {}) => {
  const playEffect = vi.fn(() => Promise.resolve("complete"));
  const pad = {
    connected: true,
    mapping: "standard",
    axes: [steer, 0, 0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => ({
      value: values[i] ?? 0,
      pressed: (values[i] ?? 0) > 0,
    })),
    vibrationActuator: { playEffect },
  };
  vi.stubGlobal("navigator", { getGamepads: () => [null, pad] });
  return playEffect;
};

const read = (gamepad: GamepadInput, keys = {}) => {
  const command = { ...createCommand(), ...keys };
  gamepad.poll();
  gamepad.addTo(command);
  return command;
};

describe("GamepadInput", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ignores the dead zone and keeps the full range", () => {
    const gamepad = new GamepadInput(tuning);
    connect(tuning.stickDeadZone);
    expect(read(gamepad).steer).toBe(0);
    connect(-1);
    expect(read(gamepad).steer).toBe(-1);
  });

  it("subtracts the brake trigger from the throttle trigger", () => {
    const gamepad = new GamepadInput(tuning);
    connect(0, { [buttons.throttle]: 1 });
    expect(read(gamepad).throttle).toBe(1);
    connect(0, { [buttons.brake]: 1 });
    expect(read(gamepad).throttle).toBe(-1);
  });

  it("keeps the larger value of the keyboard and the gamepad", () => {
    const gamepad = new GamepadInput(tuning);
    connect(0.5);
    expect(read(gamepad, { steer: -1 }).steer).toBe(-1);
  });

  it("gives one power for each press, and none for a button that is already down", () => {
    const gamepad = new GamepadInput(tuning);
    connect(0, { [buttons.power]: 1 });
    expect(read(gamepad).power).toBe(false);
    connect(0);
    read(gamepad);
    connect(0, { [buttons.power]: 1 });
    expect(read(gamepad).power).toBe(true);
    expect(read(gamepad).power).toBe(false);
  });

  it("stops the truck when the gamepad disconnects", () => {
    const gamepad = new GamepadInput(tuning);
    connect(1, { [buttons.throttle]: 1 });
    read(gamepad);
    vi.stubGlobal("navigator", { getGamepads: () => [null] });
    expect(read(gamepad)).toMatchObject({ steer: 0, throttle: 0 });
  });

  it("vibrates only for the player who drives with the gamepad", () => {
    const gamepad = new GamepadInput(tuning);
    const idle = connect(0);
    read(gamepad);
    gamepad.rumble(1, 0);
    expect(idle).not.toHaveBeenCalled();

    const driving = connect(1);
    read(gamepad);
    gamepad.rumble(1, 0);
    gamepad.rumble(0.5, 1);
    expect(driving).toHaveBeenCalledTimes(1);
  });
});
