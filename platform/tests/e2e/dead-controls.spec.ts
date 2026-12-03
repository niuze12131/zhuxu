import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("控件可用性（防死按钮）", () => {
  test("顶栏搜索框点击后打开命令面板", async ({ page }) => {
    await login(page);
    await page.locator(".topbar input.input").click();
    await expect(page.locator(".pal")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".pal")).toHaveCount(0);
  });

  test("命令面板的「新建工作包」跳到创建页", async ({ page }) => {
    await login(page);
    await page.locator(".topbar input.input").click();
    await expect(page.locator(".pal")).toBeVisible();
    await page.locator(".pal input").click();
    await page.keyboard.type("新建工作包", { delay: 60 });
    const item = page.locator(".pal-item").filter({ hasText: "新建工作包" });
    await expect(item).toBeVisible({ timeout: 10_000 });
    await item.click();
    await expect(page).toHaveURL(/\/work-packages\/new/, { timeout: 10_000 });
  });

  test("工作包列表的「新建工作包」是链接而不是死按钮", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    const link = page.getByRole("link", { name: "新建工作包" });
    await expect(link).toHaveAttribute("href", "/work-packages/new");
  });

  test("概览的「编辑项目」可进入", async ({ page }) => {
    await login(page);
    await page.goto("/overview");
    await page.getByRole("link", { name: "编辑项目" }).click();
    await expect(page).toHaveURL(/\/overview\/edit/);
  });
});
