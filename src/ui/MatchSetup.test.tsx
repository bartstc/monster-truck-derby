import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MatchSetup } from "./MatchSetup";
import { useSetupStore } from "./stores/setup-store";

describe("MatchSetup", () => {
  it("stores the HP that the player selects", () => {
    render(<MatchSetup />);

    fireEvent.click(screen.getByRole("button", { name: "2000" }));

    expect(useSetupStore.getState().maxHp).toBe(2000);
    expect(screen.getByRole("button", { name: "2000" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("hides the choices when the player closes the panel", () => {
    render(<MatchSetup />);

    fireEvent.click(screen.getByRole("button", { name: "Setup ×" }));

    expect(screen.queryByRole("button", { name: "2000" })).toBeNull();
  });
});
