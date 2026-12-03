import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("跨项目视图的可见范围", () => {
  test("普通成员在项目总览只看到自己参与的项目", async ({ page }) => {
    await login(page, "member");
    await page.goto("/portfolio");
    const title = await page.locator(".page-title").innerText();
    const count = Number(title.match(/(\d+) 个项目/)?.[1] ?? 0);
    expect(count).toBeGreaterThanOrEqual(1);
    expect(await page.locator("tbody tr").count()).toBe(count);
    // 没参与的项目不应出现
    await expect(page.locator("tbody")).not.toContainText("智慧停车");
  });

  test("管理员在项目总览看到全部项目", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio");
    expect(await page.locator("tbody tr").count()).toBeGreaterThanOrEqual(8);
  });

  test("成员的工作台统计不含未参与项目", async ({ page }) => {
    await login(page, "member");
    await page.goto("/dashboard");
    // 种子里有 3 个进行中项目，成员只参与其中 1 个
    const text = await page.locator("body").innerText();
    const active = text.match(/进行中项目\s*(\d+)/);
    expect(active).not.toBeNull();
    expect(Number(active![1])).toBeLessThanOrEqual(1);
  });

  test("成员只能看到自己项目的维保台账", async ({ page }) => {
    await login(page, "member");
    await page.goto("/warranty");
    await expect(page.locator(".page-title")).toContainText("维保管理");
    const text = await page.locator("body").innerText();
    // 「智慧停车一期」不在林岚的项目范围内
    expect(text).not.toContain("智慧停车");
  });

  test("项目下拉只列自己参与的项目", async ({ page }) => {
    await login(page, "member");
    await page.goto("/dashboard");
    await page.locator(".switch-btn").click();
    const menu = page.locator(".nav-group").filter({ hasText: "当前项目" }).locator(".menu-item");
    expect(await menu.count()).toBeGreaterThanOrEqual(1);
    // 下拉里不会出现自己没参与的项目
    await expect(menu.first()).toBeVisible();
    const text = await page.locator(".nav-group").filter({ hasText: "当前项目" }).innerText();
    expect(text).not.toContain("智慧停车");
  });
});
