import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("完成度滑块", () => {
  test("拖动/点档位会同步百分比，且仍可精确输入", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/5");

    const number = page.locator('input[name="progress"]');
    const slider = page.locator('input[type="range"][aria-label="拖动设置完成度"]');
    await expect(slider).toBeVisible();

    await slider.focus();
    await page.keyboard.press("Home");
    for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
    await expect(number).toHaveValue("50");
    await expect(slider).toHaveValue("50");

    await page.keyboard.press("End");
    await expect(number).toHaveValue("100");

    await number.fill("35");
    await expect(slider).toHaveValue("35");
  });
});
