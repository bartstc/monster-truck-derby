# Waiting and Assertions

How a test waits for the game and checks the outcome.

## Constraints

- Locator actions and web-first assertions (`await expect(locator).to…`) are the only waiting mechanism.
- Never `waitForTimeout`, `waitForLoadState("networkidle")`, `waitForSelector`, or a value read once and passed to
  `expect`.
- The canvas is not readable. Assert the HUD, the screen, the events of the page (errors), or the canvas attributes.
- A match continues in real time. For a result that takes time, increase the timeout of that one assertion, with a
  comment that gives the reason.
- Hold a key until the result is visible, then release it. Do not hold it for a fixed time.
- A negative assertion (`not.toBeVisible()`) needs a positive control in the same test.

## Replacements

| Instead of                                   | Use                                                |
| -------------------------------------------- | -------------------------------------------------- |
| `page.waitForTimeout(n)` after a key press   | A web-first assertion on the HUD                   |
| `waitForLoadState("networkidle")`            | `await expect(menuPage.startButton).toBeVisible()` |
| `expect(await el.isVisible()).toBe(true)`    | `await expect(el).toBeVisible()`                   |
| `expect(await el.textContent()).toBe(x)`     | `await expect(el).toHaveText(x)`                   |
| A loop that polls a value that is not in DOM | `await expect.poll(() => read()).toBe(x)`          |

## Example

```ts
await test.step("the countdown ends", async () => {
  // The countdown takes 3 s.
  await expect(matchPage.countdown).toBeHidden({ timeout: 10_000 });
  await expect(matchPage.hp).toBeVisible(); // positive control
});
```
