import { type Locator, type Page } from "@playwright/test";

export class MenuPage {
  readonly title: Locator;
  readonly startButton: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByRole("heading", { name: "Monster Truck Derby" });
    this.startButton = page.getByRole("button", { name: "Start" });
  }

  async goto() {
    await this.page.goto("/");
  }

  async startMatch() {
    await this.startButton.click();
  }
}
