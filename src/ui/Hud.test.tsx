import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Hud } from "./Hud";
import { useHudStore } from "./stores/hud-store";

describe("Hud", () => {
  it("shows the name of the watched truck only while the player watches", () => {
    useHudStore.setState({ watching: "" });
    const { unmount } = render(<Hud />);
    expect(screen.queryByRole("img", { name: "A/D SWITCH" })).toBeNull();
    unmount();

    useHudStore.setState({ watching: "Bot 3" });
    render(<Hud />);

    expect(screen.getByRole("img", { name: "Bot 3" })).not.toBeNull();
    expect(screen.getByRole("img", { name: "A/D SWITCH" })).not.toBeNull();
  });
});
