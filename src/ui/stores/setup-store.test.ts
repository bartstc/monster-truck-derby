import { describe, expect, it } from "vitest";

import { savedTruck } from "./setup-store";

describe("savedTruck", () => {
  it("gives the truck of the last visit", () => {
    expect(savedTruck({ truckType: "frost" }, "hades")).toBe("frost");
  });

  it.each([undefined, {}, { truckType: "removed-truck" }, { truckType: 3 }])(
    "gives the fallback for %o",
    (saved) => {
      expect(savedTruck(saved, "hades")).toBe("hades");
    }
  );
});
