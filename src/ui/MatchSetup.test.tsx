import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { MatchSetup } from "./MatchSetup";
import { useGarageStore } from "./stores/garage-store";
import { useSetupStore } from "./stores/setup-store";

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("MatchSetup", () => {
  beforeEach(() => useGarageStore.setState({ page: null }));

  it("stores a choice, closes its page and shows it in the list", () => {
    render(<MatchSetup />);

    click(/^HP/);
    click("2000");

    expect(useSetupStore.getState().maxHp).toBe(2000);
    expect(screen.getByRole("button", { name: /^HP\s*2000$/ })).toHaveFocus();
  });

  it("stores the weather", () => {
    render(<MatchSetup />);

    click(/^Weather/);
    click("Night");

    expect(useSetupStore.getState().weather).toBe("night");
  });

  it("keeps the page of the trucks open and shows the stats", () => {
    render(<MatchSetup />);

    click(/^Truck/);
    click("Frost");

    expect(useSetupStore.getState().truckType).toBe("frost");
    expect(screen.getByRole("heading", { name: "Cryo Mode" })).toBeVisible();
    click("< Back");
    expect(screen.queryByRole("button", { name: "Frost" })).toBeNull();
  });
});
