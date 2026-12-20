import { type Locator, type Page } from "@playwright/test";

export class MatchPage {
  readonly canvas: Locator;

  constructor(page: Page) {
    this.canvas = page.locator("canvas");
  }
}
