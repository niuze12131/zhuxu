import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("页面守卫", () => {
  test("成员访问团队负载被弹回工作台", async ({ page }) => {
    await login(page, "member");
    await page.goto("/workload");
    await expect(page).toHaveURL(/\/dashboard\?denied=workload/);
  });

  test("非管理员访问平台设置被弹回工作台", async ({ page }) => {
    await login(page, "member");
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/dashboard\?denied=admin/);
  });

  test("管理员可进入平台设置", async ({ page }) => {
    await login(page, "pm");
    await page.goto("/admin");
    await expect(page.locator(".page-title")).toContainText("平台设置");
    await expect(page.locator(".settings-nav")).toBeVisible();
    await expect(page.locator(".settings-tab")).toHaveCount(7);
    await expect(page.locator(".settings-tab.is-on")).toContainText("组织信息");
  });

  test("项目经理可进入团队负载", async ({ page }) => {
    await login(page, "pm");
    await page.goto("/workload");
    await expect(page.locator(".page-title")).toContainText("团队负载");
  });
});

test.describe("团队负载视图", () => {
  test("跨项目展示成员 × 4 周与利用率", async ({ page }) => {
    await login(page, "pm");
    await page.goto("/workload");
    const head = page.locator("thead").first();
    await expect(head).toContainText("本周");
    await expect(head).toContainText("4 周合计");
    await expect(head).toContainText("利用率");
    // 种子里项目 1 有 6 名成员，跨项目视图应列出多人而不是只有自己
    expect(await page.locator("tbody").first().locator("tr").count()).toBeGreaterThanOrEqual(5);
  });

  test("按项目拆分本周分配", async ({ page }) => {
    await login(page, "pm");
    await page.goto("/workload");
    await expect(page.locator(".card-title").filter({ hasText: "本周按项目拆分" })).toBeVisible();
  });
});
