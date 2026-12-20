import { expect, test } from "./fixtures";

test("starts a match and draws at the art resolution", async ({
  menuPage,
  matchPage,
  errors,
}) => {
  await menuPage.goto();
  await menuPage.startMatch();

  await expect(matchPage.canvas).toBeVisible();
  await expect(matchPage.canvas).toHaveAttribute("width", "480");
  await expect(matchPage.canvas).toHaveAttribute("height", "270");
  expect(errors).toEqual([]);
});
