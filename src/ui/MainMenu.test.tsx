import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MainMenu } from "./MainMenu";

describe("MainMenu", () => {
  it("starts a match from the Start button", () => {
    const onStart = vi.fn();
    render(<MainMenu onStart={onStart} />);

    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    expect(onStart).toHaveBeenCalledOnce();
  });
});
