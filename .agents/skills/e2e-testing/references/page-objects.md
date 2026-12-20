# Page Objects

One class for each screen. It knows how to find and operate the screen, and it does not know what is correct.

## Constraints

- File: `e2e/pages/<Screen>Page.ts`, PascalCase, the same name as the class.
- Expose `readonly` locators. Tests assert on them.
- A method is an action of the player: `startMatch()`, `pause()`, `hold(key)`. It returns `Promise<void>`.
- A navigation method can end with one readiness assertion. No other method has an assertion.
- Keys are `KeyboardEvent.code` values.
- No `page.evaluate` into the game. If a test needs a value, the HUD shows it.

## Example

```ts
import { type Locator, type Page } from "@playwright/test";

export class MatchPage {
  readonly canvas: Locator;
  readonly hp: Locator;
  readonly quitButton: Locator;

  constructor(private readonly page: Page) {
    this.canvas = page.locator("canvas"); // a canvas has no role
    this.hp = page.getByRole("meter", { name: "HP" });
    this.quitButton = page.getByRole("button", { name: "Quit" });
  }

  async hold(code: string) {
    await this.page.keyboard.down(code);
  }

  async release(code: string) {
    await this.page.keyboard.up(code);
  }

  async pause() {
    await this.page.keyboard.press("Escape");
  }
}
```
