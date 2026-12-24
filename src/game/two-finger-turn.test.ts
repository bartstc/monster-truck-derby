// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { TwoFingerTurn } from "./two-finger-turn";

const send = (
  type: string,
  pointerId: number,
  [clientX, clientY]: [number, number],
  target: EventTarget = document.body
) => {
  const event = new MouseEvent(type, { bubbles: true, clientX, clientY });
  Object.assign(event, { pointerId, pointerType: "touch" });
  target.dispatchEvent(event);
};

describe("TwoFingerTurn", () => {
  let yaw = 0;
  let fingers: TwoFingerTurn;

  beforeEach(() => {
    yaw = 0;
    fingers = new TwoFingerTurn(0.01, (rad) => (yaw += rad));
  });

  afterEach(() => fingers.dispose());

  it("turns by the angle between the fingers", () => {
    send("pointerdown", 1, [0, 0]);
    send("pointerdown", 2, [100, 0]);
    // A quarter turn to the right, around the first finger.
    send("pointermove", 2, [100, 100]);
    send("pointermove", 2, [0, 100]);

    // The finger also moved 100 px to the left, and half of it counts.
    expect(yaw).toBeCloseTo(-Math.PI / 2 - 0.5);
  });

  it("turns when both fingers move to the side", () => {
    send("pointerdown", 1, [0, 0]);
    send("pointerdown", 2, [0, 100]);
    send("pointermove", 1, [50, 0]);
    send("pointermove", 2, [50, 100]);

    expect(yaw).toBeCloseTo(0.5);
  });

  it("ignores one finger, and a finger on a button", () => {
    const button = document.body.appendChild(document.createElement("button"));
    send("pointerdown", 1, [0, 0]);
    send("pointerdown", 2, [100, 0], button);
    send("pointermove", 1, [50, 50]);
    button.remove();

    expect(fingers.active).toBe(false);
    expect(yaw).toBe(0);
  });
});
