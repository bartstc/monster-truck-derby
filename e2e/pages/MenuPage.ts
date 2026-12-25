import { type Locator, type Page } from "@playwright/test";

export class MenuPage {
  readonly title: Locator;
  readonly startButton: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByRole("heading", { name: "Monster Truck Derby" });
    this.startButton = page.getByRole("button", {
      name: "Start",
      exact: true,
    });
  }

  async goto() {
    // The first visit has a random truck, so each test starts with the same saved one.
    await this.page.addInitScript(() =>
      localStorage.setItem(
        "monster-truck-derby-setup",
        JSON.stringify({ state: { truckType: "thunder" }, version: 0 })
      )
    );
    await this.page.goto("/");
    // The title screen waits for the first input, because the browser then permits the sound.
    await this.page.getByRole("button", { name: "Click to start" }).click();
  }

  async startMatch() {
    await this.startButton.click();
  }
}
