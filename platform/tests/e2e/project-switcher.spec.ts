import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("项目切换", () => {
  test("侧栏每个菜单都有图标（sprite 命中）", async ({ page }) => {
    await login(page);
    const missing = await page.evaluate(() =>
      [...document.querySelectorAll(".nav-item")].filter((a) => {
        const href = a.querySelector("use")?.getAttribute("href") ?? "";
        return !href || !document.querySelector(`symbol${href}`);
      }).map((a) => a.textContent?.trim()),
    );
    expect(missing).toEqual([]);
  });

  test("切换控件在「当前项目」分组内，下拉列出全部项目", async ({ page }) => {
    await login(page);
    const group = page.locator(".nav-group").filter({ hasText: "当前项目" });
    await expect(group.locator(".nav-switch")).toBeVisible();
    await group.locator(".switch-btn").click();
    // 其他用例可能已新建项目，这里只要求至少覆盖种子里的 8 个
    expect(await group.locator(".menu-item").count()).toBeGreaterThanOrEqual(8);
  });

  test("选择另一个项目后侧栏与页面都跟随切换", async ({ page }) => {
    await login(page);
    const group = page.locator(".nav-group").filter({ hasText: "当前项目" });
    await group.locator(".switch-btn").click();
    await group.getByRole("menuitem", { name: /办公园区网络改造/ }).click();
    await page.waitForTimeout(1200);
    await expect(group.locator(".switch-name")).toContainText("办公园区网络改造");

    await page.reload();
    await expect(page.locator(".nav-group").filter({ hasText: "当前项目" }).locator(".switch-name")).toContainText("办公园区网络改造");
  });
});
