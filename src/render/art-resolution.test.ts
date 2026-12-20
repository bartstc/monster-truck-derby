import { describe, expect, it } from "vitest";

import { integerScale } from "./art-resolution";

describe("integerScale", () => {
  it.each([
    [1920, 1080, 4],
    [1919, 1080, 3],
    [1920, 600, 2],
    [200, 100, 1],
  ])("scales to %i x %i with factor %i", (width, height, expected) => {
    expect(integerScale(width, height)).toBe(expected);
  });
});
