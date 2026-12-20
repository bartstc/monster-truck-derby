import { expect, test } from "./fixtures";

test("menu", async ({ page, menuPage }) => {
  await menuPage.goto();
  await expect(menuPage.startButton).toBeVisible();

  await expect(page).toHaveScreenshot("menu.png");
});
