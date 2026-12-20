import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Speedometer } from "./Speedometer";

describe("Speedometer", () => {
  it("shows the speed in km/h", () => {
    render(<Speedometer speed={10} maxSpeed={40} />);

    expect(screen.getByRole("meter", { name: "Speed" })).toHaveAttribute(
      "aria-valuenow",
      "36"
    );
    expect(screen.getByRole("img", { name: "36" })).toBeInTheDocument();
  });
});
