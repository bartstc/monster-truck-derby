import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MuteButton } from "./MuteButton";

describe("MuteButton", () => {
  it.each([
    ["Mute", false],
    ["Unmute", true],
  ])("offers %s and reports the click", (name, muted) => {
    const onToggle = vi.fn();
    render(<MuteButton muted={muted} onToggle={onToggle} />);

    fireEvent.click(screen.getByRole("button", { name }));

    expect(onToggle).toHaveBeenCalledOnce();
  });
});
