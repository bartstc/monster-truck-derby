import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Minimap } from "./Minimap";
import { useMapStore } from "./stores/map-store";

describe("Minimap", () => {
  it("shows the player and an eliminated truck", () => {
    useMapStore.setState({
      version: 1,
      trucks: [0, 0, 1, 1, 90, 2, 10, 10, 0, 0, 0, 3],
    });
    render(<Minimap />);

    const map = screen.getByRole("img", { name: "Map" });

    expect(map.querySelector('[data-player="true"]')).not.toBeNull();
    expect(map.querySelector('[data-alive="false"]')).not.toBeNull();
  });
});
