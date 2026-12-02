import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("新建项目", () => {
  test("项目经理可从项目总览创建项目并自动切换", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio");
    await page.getByRole("link", { name: "新建项目" }).click();
    await expect(page).toHaveURL(/\/portfolio\/new/);

    const code = await page.locator('input[name="code"]').inputValue();
    expect(code).toMatch(/^PRJ-\d{4}-\d{3}$/);

    await page.fill('input[name="name"]', "验收演示项目");
    await page.fill('input[name="client"]', "演示甲方");
    await page.selectOption('select[name="status"]', "active");
    await page.getByRole("button", { name: "创建项目" }).click();

    await expect(page).toHaveURL(/\/overview\?created=\d+/, { timeout: 10_000 });
    await expect(page.locator(".page-title")).toContainText("概览");

    // 侧栏「当前项目」已切到新项目
    await expect(page.locator(".nav-group").filter({ hasText: "当前项目" }).locator(".switch-name")).toContainText("验收演示项目");

    // 总览里能看到
    await page.goto("/portfolio");
    await expect(page.locator("tbody")).toContainText("验收演示项目");
  });

  test("编号重复时给出错误提示且不创建", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio/new");
    await page.fill('input[name="code"]', "PRJ-2026-011");
    await page.fill('input[name="name"]', "重复编号测试");
    await page.fill('input[name="client"]', "某甲方");
    await page.getByRole("button", { name: "创建项目" }).click();
    await expect(page.locator(".state-error")).toContainText("已存在");
    await expect(page).toHaveURL(/\/portfolio\/new/);
  });

  test("只读观察者看不到新建入口，直连也被拦截", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/portfolio");
    await expect(page.getByRole("link", { name: "新建项目" })).toHaveCount(0);
    await page.goto("/portfolio/new");
    await expect(page).toHaveURL(/\/portfolio\?denied=create/);
  });
});
