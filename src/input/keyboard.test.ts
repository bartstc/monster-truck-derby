import { beforeEach, describe, expect, it } from "vitest";

import { createCommand } from "@/test-lib/run-sim";

import { Keyboard } from "./keyboard";

const BINDINGS = {
  forward: ["KeyW", "ArrowUp"],
  backward: ["KeyS"],
  left: ["KeyA"],
  right: ["KeyD"],
  handbrake: ["Space"],
  boost: ["ShiftLeft"],
  flip: ["KeyR"],
  power: ["KeyE"],
};

describe("Keyboard", () => {
  let target: EventTarget;
  let keyboard: Keyboard;

  beforeEach(() => {
    target = new EventTarget();
    keyboard = new Keyboard(target, BINDINGS);
  });

  const send = (type: "keydown" | "keyup", code: string, extend = {}) => {
    const event = Object.assign(new Event(type, { cancelable: true }), {
      code,
      ...extend,
    });
    target.dispatchEvent(event);
    return event;
  };

  const read = () => {
    const command = createCommand();
    keyboard.read(command);
    return command;
  };

  it.each([
    ["KeyW", { throttle: 1 }],
    ["ArrowUp", { throttle: 1 }],
    ["KeyS", { throttle: -1 }],
    ["KeyA", { steer: -1 }],
    ["KeyD", { steer: 1 }],
    ["Space", { handbrake: true }],
    ["ShiftLeft", { boost: true }],
  ])("changes %s into a command until the release", (code, expected) => {
    send("keydown", code);
    expect(read()).toEqual(createCommand(expected));

    send("keyup", code);
    expect(read()).toEqual(createCommand());
  });

  it("gives 0 for opposite keys", () => {
    for (const code of ["KeyW", "KeyS", "KeyA", "KeyD"]) send("keydown", code);

    expect(read()).toEqual(createCommand());
  });

  it("gives one flip for each press, also for a press between two ticks", () => {
    send("keydown", "KeyR");
    send("keyup", "KeyR");
    expect(read().flip).toBe(true);
    expect(read().flip).toBe(false);

    send("keydown", "KeyR", { repeat: true });
    expect(read().flip).toBe(false);
  });

  it("releases all keys when the window loses the focus", () => {
    send("keydown", "KeyW");
    target.dispatchEvent(new Event("blur"));

    expect(read().throttle).toBe(0);
  });

  it("stops the scroll of the page only for its own keys", () => {
    expect(send("keydown", "Space").defaultPrevented).toBe(true);
    expect(send("keydown", "KeyX").defaultPrevented).toBe(false);
    expect(send("keydown", "KeyR", { ctrlKey: true }).defaultPrevented).toBe(
      false
    );
  });

  it("ignores the keys after dispose", () => {
    keyboard.dispose();
    send("keydown", "KeyW");

    expect(read().throttle).toBe(0);
  });

  it("releases the keys and ignores new keys while it is disabled", () => {
    send("keydown", "KeyW");
    send("keydown", "KeyE");

    keyboard.setEnabled(false);
    const space = send("keydown", "Space");

    expect(space.defaultPrevented).toBe(false);
    expect(read()).toEqual(createCommand());
  });
});
