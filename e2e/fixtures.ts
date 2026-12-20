import { test as base } from "@playwright/test";

import { MatchPage } from "./pages/MatchPage";
import { MenuPage } from "./pages/MenuPage";

interface Fixtures {
  menuPage: MenuPage;
  matchPage: MatchPage;
  /** Page errors and console errors since the start of the test. */
  errors: string[];
}

export const test = base.extend<Fixtures>({
  menuPage: async ({ page }, use) => {
    await use(new MenuPage(page));
  },
  matchPage: async ({ page }, use) => {
    await use(new MatchPage(page));
  },
  errors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await use(errors);
  },
});

export { expect } from "@playwright/test";
