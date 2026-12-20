import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { NitroBar } from "./NitroBar";

describe("NitroBar", () => {
  it.each([
    [1, "false"],
    [0, "true"],
  ])("shows a meter of %s with empty = %s", (meter, empty) => {
    render(<NitroBar meter={meter} />);

    const bar = screen.getByRole("meter", { name: "Nitro" });

    expect(bar).toHaveAttribute("data-empty", empty);
  });
});
