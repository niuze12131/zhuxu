import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("文档", () => {
  test("可新建文档并在分类下出现", async ({ page }) => {
    await login(page);
    await page.goto("/docs");
    await page.getByRole("link", { name: "新建文档" }).click();
    await expect(page).toHaveURL(/\/docs\/new/);

    await page.fill('input[name="title"]', "E2E 数据迁移方案");
    await page.selectOption('select[name="category"]', "design");
    await page.getByRole("button", { name: "创建文档" }).click();

    await expect(page).toHaveURL(/\/docs\/\d+/, { timeout: 10_000 });
    await expect(page.locator(".page-title")).toContainText("E2E 数据迁移方案");

    await page.goto("/docs");
    await expect(page.locator("body")).toContainText("E2E 数据迁移方案");
  });

  test("新建文档可指定归属项目", async ({ page }) => {
    await login(page);
    await page.goto("/docs/new");
    await page.locator('select[name="projectId"]').selectOption({ label: "办公园区网络改造" });
    await page.fill('input[name="title"]', "E2E 指定项目文档");
    await page.getByRole("button", { name: "创建文档" }).click();
    await page.waitForURL(/\/docs\/\d+/, { timeout: 10_000 });
    await page.goto("/docs");
    const row = page.locator("tr").filter({ hasText: "E2E 指定项目文档" });
    await expect(row).toContainText("办公园区网络改造");
  });

  test("观察者看不到新建文档入口", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/docs");
    await expect(page.getByRole("link", { name: "新建文档" })).toHaveCount(0);
  });
});

test.describe("会议", () => {
  test("可新建会议并填写参会人与会议结论，详情页可修改", async ({ page }) => {
    await login(page);
    await page.goto("/meetings");
    await page.getByRole("link", { name: "新建会议" }).click();
    await expect(page).toHaveURL(/\/meetings\/new/);

    await page.fill('input[name="title"]', "E2E 集成联调例会");
    await page.fill('input[name="startAt"]', "2026-12-10T10:00");
    await page.fill('input[name="participants"]', "周维、林岚");
    await page.fill('textarea[name="conclusion"]', "E2E 会议结论：联调排期确认");
    await page.getByRole("button", { name: "创建会议" }).click();

    await expect(page).toHaveURL(/\/meetings\/\d+/, { timeout: 10_000 });
    await expect(page.locator(".page-sub")).toContainText("参会人：周维、林岚");
    await expect(page.locator('textarea[name="conclusion"]')).toHaveValue("E2E 会议结论：联调排期确认");

    // 修改结论
    await page.fill('textarea[name="conclusion"]', "E2E 会议结论：联调排期确认（已更新）");
    await page.getByRole("button", { name: "保存会议" }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator('textarea[name="conclusion"]')).toHaveValue("E2E 会议结论：联调排期确认（已更新）");
  });

  test("新建会议可指定归属项目", async ({ page }) => {
    await login(page);
    await page.goto("/meetings/new");
    await page.locator('select[name="projectId"]').selectOption({ label: "办公园区网络改造" });
    await page.fill('input[name="title"]', "E2E 指定项目会议");
    await page.getByRole("button", { name: "创建会议" }).click();
    await page.waitForURL(/\/meetings\/\d+/, { timeout: 10_000 });
    await page.goto("/meetings");
    const row = page.locator("tbody tr").filter({ hasText: "E2E 指定项目会议" });
    await expect(row).toContainText("办公园区网络改造");
  });

  test("会议结论在列表可见", async ({ page }) => {
    await login(page);
    await page.goto("/meetings");
    await page.getByRole("link", { name: "E2E 集成联调例会" }).first().click();
    await page.fill('textarea[name="conclusion"]', "E2E 结论：接口联调已完成");
    await page.getByRole("button", { name: "保存会议" }).click();
    await page.waitForTimeout(1000);
    await page.goto("/meetings");
    await expect(page.locator("tbody tr").filter({ hasText: "E2E 集成联调例会" })).toContainText("E2E 结论：接口联调已完成");
  });
});
