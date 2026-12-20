import { expect, test } from "./fixtures";

test("starts a match and draws at an integer multiple of the art resolution", async ({
  menuPage,
  matchPage,
  errors,
}) => {
  await menuPage.goto();
  await menuPage.startMatch();

  await expect(matchPage.canvas).toBeVisible();
  // The viewport is 1280×720, so the largest integer scale of 480×270 is 2.
  await expect(matchPage.canvas).toHaveAttribute("width", "960");
  await expect(matchPage.canvas).toHaveAttribute("height", "540");
  expect(errors).toEqual([]);
});
