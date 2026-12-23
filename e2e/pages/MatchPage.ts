import { type Locator, type Page } from "@playwright/test";

export class MatchPage {
  readonly canvas: Locator;
  private readonly tuning: Locator;
  private readonly weather: Locator;

  constructor(page: Page) {
    // The callouts of the strikes have their own canvas over the scene. It is hidden from assistive technology.
    this.canvas = page.locator("canvas:not([aria-hidden])");
    // The name starts with the arrow that lil-gui draws in its CSS.
    this.tuning = page.getByRole("button", { name: /Tuning$/ });
    this.weather = page.locator(".lil-gui select");
  }

  /** The tuning panel exists only on the dev server. It is closed at the start. */
  async selectWeather(name: string) {
    if ((await this.tuning.getAttribute("aria-expanded")) === "false") {
      await this.tuning.click();
    }
    await this.weather.selectOption(name);
  }
}
