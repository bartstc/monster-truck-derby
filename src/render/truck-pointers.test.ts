import { describe, expect, it } from "vitest";

import { DIRECTIONS, directionOf, nearestIndex } from "./truck-pointers";

describe("directionOf", () => {
  it.each([
    [1, 0, 0],
    [0, 1, DIRECTIONS / 4],
    [-1, 0, DIRECTIONS / 2],
    [0, -1, (DIRECTIONS * 3) / 4],
    [1, -0.001, 0],
  ])("finds the direction of (%s, %s)", (dx, dy, expected) => {
    expect(directionOf(dx, dy)).toBe(expected);
  });
});

describe("nearestIndex", () => {
  it("ignores the trucks without an arrow", () => {
    expect(nearestIndex([Infinity, 40, 12, Infinity])).toBe(2);
    expect(nearestIndex([Infinity, Infinity])).toBe(-1);
  });
});
