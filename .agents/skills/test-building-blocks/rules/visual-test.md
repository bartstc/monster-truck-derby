## Visual Test

_Subject: a static screen · File: `e2e/<screen>.visual.ts`_

Compares a screen with a committed screenshot. Runs in the Playwright project `visual`, in a pinned container. The
commands and the reasons are in [`docs/tests/visual-testing.md`](../../../../docs/tests/visual-testing.md).

### Constraints

- Only static screens: menu, settings, results. Never a frame of a match: particles, the sub-pixel camera and the GPU
  make each frame different.
- One screenshot for each state that has a different layout. Not one for each value.
- Before the screenshot, wait with a web-first assertion for the last element that appears.
- Use the page objects in `e2e/pages/`.
- Mask or stop anything that moves. If an animation is CSS, `toHaveScreenshot` stops it.
- A baseline comes only from the container (`pnpm test:visual:update`). The config refuses an update outside it.
- Do not increase `threshold` or `maxDiffPixelRatio` for one test.

### Example

```ts
import { expect, test } from "./fixtures";

test("menu", async ({ page, menuPage }) => {
  await menuPage.goto();
  await expect(menuPage.startButton).toBeVisible();

  await expect(page).toHaveScreenshot("menu.png");
});
```

### Anti-patterns

❌ A new baseline without a look at the difference image.

❌ A screenshot as the proof of behaviour. Use `hook-test` or E2E.
