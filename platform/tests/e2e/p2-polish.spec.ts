import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("P2 体验优化", () => {
  test("未勾选时不显示批量条，勾选后出现", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    await expect(page.locator(".toolbar")).toHaveCount(1);
    await expect(page.getByText("已选")).toHaveCount(0);
    await page.locator(".row-check").first().click();
    await expect(page.getByText(/已选 \d+ 项/)).toBeVisible();
  });

  test("列表页脚说明按顶层条目分页", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    await expect(page.locator(".table-foot")).toContainText("按顶层条目分页");
  });

  test("通知面板可跳转到期提醒中心", async ({ page }) => {
    await login(page);
    await page.locator("button[title='通知']").click();
    await page.getByRole("link", { name: /查看全部到期提醒/ }).click();
    await expect(page).toHaveURL(/\/reminders/);
  });

  test("维保台账可直接编辑质保", async ({ page }) => {
    await login(page);
    await page.goto("/warranty");
    await page.getByRole("button", { name: /^编辑/ }).first().click();
    await expect(page).toHaveURL(/\/overview\/edit/, { timeout: 10_000 });
    await expect(page.locator(".page-title")).toContainText("编辑项目");
  });

  test("新建项目勾选模板后生成 12 个阶段", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio/new");
    await expect(page.locator(".page-sub")).toContainText("模板");
    await page.waitForLoadState("networkidle");
    await page.locator(".tpl-switch").click();
    await expect(page.locator('input[name="useTemplate"]')).toBeChecked();
    await page.fill('input[name="name"]', "E2E 模板项目");
    await page.fill('input[name="client"]', "某甲方");
    await page.getByRole("button", { name: "创建项目" }).click();
    await page.waitForURL(/\/portfolio\?created=\d+/, { timeout: 10_000 });
    await page.goto("/work-packages");
    await expect(page.locator("tbody")).toContainText("阶段：01_项目调研");
    await expect(page.locator("tbody")).toContainText("阶段：12_后期维护");
  });

  test("移动端有搜索入口并能打开命令面板", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page);
    await page.getByRole("button", { name: "搜索" }).click();
    await expect(page.locator(".pal-mask")).toBeVisible();
  });
});
