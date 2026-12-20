import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PixelText } from "./PixelText";

describe("PixelText", () => {
  it("draws the text as squares with the text as its name", () => {
    render(<PixelText text="1" scale={4} />);

    const image = screen.getByRole("img", { name: "1" });

    expect(image.querySelectorAll("rect")).toHaveLength(10);
  });
});
