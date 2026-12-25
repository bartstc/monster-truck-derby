import { describe, expect, it } from "vitest";

import matchData from "@/data/match.json";

import { markersOf } from "./truck-markers";

const types = matchData.trucks.map((t) => t.type);

describe("markersOf", () => {
  it("gives each truck the color of its type", () => {
    expect(markersOf([types[3], types[0]])).toEqual([3, 0]);
  });

  it("gives two trucks of the same type different colors", () => {
    const markers = markersOf([types[2], types[1], types[2], types[3]]);

    expect(markers[0]).toBe(2);
    expect(new Set(markers).size).toBe(4);
  });
});
