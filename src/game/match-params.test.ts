import { describe, expect, it } from "vitest";

import { readMatchParams } from "./match-params";

describe("readMatchParams", () => {
  it.each([
    ["an integer", "?seed=123", 123],
    ["zero", "?seed=0", 0],
    ["a negative integer", "?seed=-5", -5],
    ["no seed", "?bots=7", 1],
    ["an empty seed", "?seed=", 1],
    ["text", "?seed=abc", 1],
    ["a number with text", "?seed=12abc", 1],
    ["a fraction", "?seed=1.5", 1],
    ["a number that is too large to be exact", "?seed=99999999999999999999", 1],
  ])("reads %s", (_name, search, seed) => {
    expect(readMatchParams(search).seed).toBe(seed);
  });

  it("reads the test switches", () => {
    expect(readMatchParams("?dummies")).toEqual({
      seed: 1,
      dummies: true,
    });
    expect(readMatchParams("").dummies).toBe(false);
  });
});
