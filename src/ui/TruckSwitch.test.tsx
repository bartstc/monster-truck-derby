import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import matchData from "@/data/match.json";

import { useSetupStore } from "./stores/setup-store";
import { TruckSwitch } from "./TruckSwitch";

describe("TruckSwitch", () => {
  it("goes around the list of the trucks in both directions", () => {
    const { trucks } = matchData;
    useSetupStore.getState().setTruckType(trucks[0].type);
    render(<TruckSwitch />);

    fireEvent.click(screen.getByRole("button", { name: "Previous truck" }));
    expect(useSetupStore.getState().truckType).toBe(trucks.at(-1)?.type);

    fireEvent.click(screen.getByRole("button", { name: "Next truck" }));
    expect(useSetupStore.getState().truckType).toBe(trucks[0].type);
  });
});
