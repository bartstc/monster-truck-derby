import { type Locator, type Page } from "@playwright/test";

export class MatchPage {
  readonly canvas: Locator;
  private readonly weather: Locator;

  constructor(page: Page) {
    this.canvas = page.locator("canvas");
    this.weather = page.locator(".lil-gui select");
  }

  /** The tuning panel exists only on the dev server. */
  async selectWeather(name: string) {
    await this.weather.selectOption(name);
  }
}
