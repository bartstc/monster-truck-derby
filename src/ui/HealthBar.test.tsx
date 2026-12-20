import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HealthBar } from "./HealthBar";

describe("HealthBar", () => {
  it.each([
    [1000, 20],
    [450, 9],
    [1, 1],
    [0, 0],
  ])("shows %s HP with %s segments", (hp, filled) => {
    render(<HealthBar hp={hp} maxHp={1000} />);

    const meter = screen.getByRole("meter", { name: "HP" });

    expect(meter).toHaveAttribute("data-filled", String(filled));
  });
});
