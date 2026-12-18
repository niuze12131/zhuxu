import { expect, test } from "@playwright/test";
import { login, submitForm } from "./helpers";

test.describe("新建工作包", () => {
  test("从列表进入创建页，编号自动生成并跳详情", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    await page.getByRole("link", { name: "新建工作包" }).click();
    await expect(page).toHaveURL(/\/work-packages\/new/);

    await page.fill('input[name="subject"]', "E2E 新建工作包");
    await page.locator('input[name="typeCode"][value="task"]').check();
    await page.locator('input[name="statusCode"][value="in_progress"]').check();
    await page.fill('input[name="estimatedHours"]', "6");
    await page.fill('textarea[name="note"]', "由 E2E 创建，用于验证创建链路");
    await submitForm(page, "创建工作包");

    await expect(page).toHaveURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
    await expect(page.locator(".page-title")).toContainText("E2E 新建工作包");
    await expect(page.locator("body")).toContainText(/WP-\d{4,6}/);

    // 创建时填写的备注应出现在「进展备注」里
    await expect(page.locator(".card").filter({ hasText: "进展备注" }).first()).toContainText("由 E2E 创建，用于验证创建链路");

    // 列表按编号升序分页展示，新编号可能不在首屏，这里以详情页为准
  });

  test("截止日期早于开始日期被拦", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "日期非法测试");
    await page.fill('input[name="startDate"]', "2026-12-20");
    await page.fill('input[name="dueDate"]', "2026-12-01");
    await submitForm(page, "创建工作包");
    await expect(page.locator(".state-error")).toContainText("截止日期不能早于开始日期");
    await expect(page).toHaveURL(/\/work-packages\/new/);
  });

  test("观察者不能创建（直连被弹回）", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/work-packages/new");
    await expect(page).toHaveURL(/\/work-packages\?denied=create/);
  });
});
