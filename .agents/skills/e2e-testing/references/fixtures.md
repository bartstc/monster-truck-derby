# Fixtures

`e2e/fixtures.ts` extends the Playwright `test` with the page objects and the shared checks.

## Constraints

- Specs import `test` and `expect` from `./fixtures`, never from `@playwright/test`.
- One fixture for each page object. A fixture makes the object; it does not navigate.
- A start state comes from the URL parameters of the game, through `menuPage.goto({ seed, bots })`.
  The URL parameters come with the first sim (Phase 1). Until then, `goto()` has no parameters.
- A fixture is lazy. Use `{ auto: true }` only for a check that each test needs.
- No shared state between tests. Tests run in parallel, each in its own browser context.

## Example

```ts
import { test as base } from "@playwright/test";

import { MenuPage } from "./pages/MenuPage";

interface Fixtures {
  menuPage: MenuPage;
  /** Page errors and console errors since the start of the test. */
  errors: string[];
}

export const test = base.extend<Fixtures>({
  menuPage: async ({ page }, use) => {
    await use(new MenuPage(page));
  },
  errors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await use(errors);
  },
});

export { expect } from "@playwright/test";
```
