import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MatchSetup } from "./MatchSetup";
import { useGarageStore } from "./stores/garage-store";
import { useSetupStore } from "./stores/setup-store";

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("MatchSetup", () => {
  beforeEach(() => useGarageStore.setState({ page: null }));

  it("starts a match from the Start button", () => {
    const onStart = vi.fn();
    render(<MatchSetup onStart={onStart} />);

    click("Start");

    expect(onStart).toHaveBeenCalledOnce();
  });

  it("stores a choice, closes its page and shows it in the list", () => {
    render(<MatchSetup onStart={vi.fn()} />);

    click(/^HP/);
    click("2000");

    expect(useSetupStore.getState().maxHp).toBe(2000);
    expect(screen.getByRole("button", { name: /^HP\s*2000$/ })).toHaveFocus();
  });

  it("keeps the page of the trucks open and shows the stats", () => {
    render(<MatchSetup onStart={vi.fn()} />);

    click(/^Truck/);
    click("Frost");

    expect(useSetupStore.getState().truckType).toBe("frost");
    expect(screen.getByRole("heading", { name: "Cryo Mode" })).toBeVisible();
    click("< Back");
    expect(screen.queryByRole("button", { name: "Frost" })).toBeNull();
  });
});
