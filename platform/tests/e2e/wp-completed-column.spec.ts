import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("工作包列表", () => {
  test("展示完成时间列", async ({ page }) => {
    await login(page);
    await page.waitForTimeout(1000);
    await page.locator(".switch-btn").click();
    await page.getByRole("menuitem", { name: /滨江智慧园区/ }).click();
    await expect(page.locator(".switch-name")).toContainText("滨江智慧园区");
    await page.goto("/work-packages?status=done");
    const heads = await page.locator("thead th").allInnerTexts();
    const idx = heads.findIndex((h) => h.trim() === "完成时间");
    expect(idx).toBeGreaterThan(-1);
    const cell = page.locator("tbody tr").first().locator("td").nth(idx);
    await expect(cell).toHaveText(/^(\d{2}-\d{2}|—)$/);
  });
});
