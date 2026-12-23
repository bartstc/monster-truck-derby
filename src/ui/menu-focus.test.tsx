import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { moveMenuFocus, nearestBox, selectMenuFocus } from "./menu-focus";
import { SoundSettings } from "./SoundSettings";
import { useSoundStore } from "./stores/sound-store";

const box = (left: number, top: number) => ({
  left,
  top,
  right: left + 10,
  bottom: top + 10,
});

describe("nearestBox", () => {
  const boxes = [box(0, 0), box(20, 0), box(0, 20), box(20, 20)];

  it.each([
    ["right", 1],
    ["down", 2],
    ["left", -1],
    ["up", -1],
  ] as const)("finds the control to the %s", (direction, expected) => {
    expect(nearestBox(boxes[0], boxes, direction)).toBe(expected);
  });
});

describe("menu focus", () => {
  it("gives the first control the focus, and then clicks it", () => {
    const onClick = vi.fn();
    render(<button onClick={onClick}>{"Start"}</button>);

    selectMenuFocus();
    expect(screen.getByRole("button")).toHaveFocus();
    expect(onClick).not.toHaveBeenCalled();

    selectMenuFocus();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("changes the volume of the slider that has the focus", () => {
    useSoundStore.getState().setMusicVolume(0.5);
    render(<SoundSettings />);
    const slider = screen.getByLabelText("Music");
    slider.focus();

    moveMenuFocus("right");

    expect(useSoundStore.getState().musicVolume).toBeCloseTo(0.55);
  });
});
