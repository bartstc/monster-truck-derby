# Journey Test

One critical path through the real page, from the start to the outcome that the player cares about.

## Constraints

- File: `e2e/<path>.spec.ts`. Import `test` and `expect` from `./fixtures`.
- One test per path, with `test.step` for each phase. The name of a step says what the player does.
- Each step ends with a web-first assertion on the state that the next step needs.
- Keep the match short: one weak bot and a fixed seed through the URL. A test has a budget of 30 s.
- Check the direction of a result, not its size: "the HP decreases", not "the HP is 640".
- Each journey fails on a page error or on a console error. The `errors` fixture collects them.

## Example

```ts
import { expect, test } from "./fixtures";

test("drives, pauses and returns to the menu", async ({
  menuPage,
  matchPage,
  errors,
}) => {
  await test.step("start a match", async () => {
    await menuPage.goto({ seed: 123, bots: 1 });
    await menuPage.startMatch();
    await expect(matchPage.canvas).toBeVisible();
  });

  await test.step("drive forward", async () => {
    await matchPage.hold("KeyW");
    await expect(matchPage.speed).not.toHaveText("0");
    await matchPage.release("KeyW");
  });

  await test.step("return to the menu", async () => {
    await matchPage.pause();
    await matchPage.quitButton.click();
    await expect(menuPage.startButton).toBeVisible();
  });

  expect(errors).toEqual([]);
});
```

## Performance journey

A scripted drive of 5 s that measures the frame rate is a journey with a loose limit (50 fps). Run it alone: parallel
workers share the CPU and the GPU, so the number is not reliable.
