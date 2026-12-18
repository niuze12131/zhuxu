import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("编辑项目信息", () => {
  test("可修改质保起止与 SLA 并回显", async ({ page }) => {
    await login(page);
    await page.goto("/overview");
    await page.getByRole("link", { name: "编辑项目" }).click();
    await expect(page).toHaveURL(/\/overview\/edit/);

    const sla = page.locator('input[name="warrantySla"]');
    await page.fill('input[name="warrantyStart"]', "2026-12-31");
    await page.fill('input[name="warrantyEnd"]', "2027-12-30");
    await sla.fill("7×24 响应 2 小时");
    await page.getByRole("button", { name: "保存" }).click();
    await expect(page).toHaveURL(/\/overview\?saved=1/, { timeout: 10_000 });

    // 概览的项目档案条展示质保到期（已从页底移到页头下方）
    await expect(page.locator(".ov3-meta")).toContainText("质保至");

    // 回编辑页确认落库
    await page.goto("/overview/edit");
    await expect(page.locator('input[name="warrantyEnd"]')).toHaveValue("2027-12-30");
    await expect(page.locator('input[name="warrantySla"]')).toHaveValue("7×24 响应 2 小时");

    // 复原
    await page.fill('input[name="warrantyStart"]', "");
    await page.fill('input[name="warrantyEnd"]', "");
    await page.fill('input[name="warrantySla"]', "");
    await page.getByRole("button", { name: "保存" }).click();
    await expect(page).toHaveURL(/\/overview\?saved=1/);
  });

  test("可修改项目负责人", async ({ page }) => {
    await login(page);
    await page.goto("/overview/edit");
    const select = page.locator('select[name="managerId"]');
    const original = await select.inputValue();
    const options = await select.locator("option").evaluateAll((els) => els.map((e) => (e as HTMLOptionElement).value));
    const target = options.find((v) => v !== original);
    expect(target).toBeTruthy();

    await select.selectOption(target!);
    await page.getByRole("button", { name: "保存" }).click();
    await expect(page).toHaveURL(/\/overview\?saved=1/, { timeout: 10_000 });

    await page.goto("/overview/edit");
    await expect(page.locator('select[name="managerId"]')).toHaveValue(target!);

    // 复原
    await page.locator('select[name="managerId"]').selectOption(original);
    await page.getByRole("button", { name: "保存" }).click();
    await expect(page).toHaveURL(/\/overview\?saved=1/);
  });

  test("日期不合法时拦截（质保到期早于开始）", async ({ page }) => {
    await login(page);
    await page.goto("/overview/edit");
    await page.fill('input[name="warrantyStart"]', "2027-01-10");
    await page.fill('input[name="warrantyEnd"]', "2026-12-31");
    await page.getByRole("button", { name: "保存" }).click();
    await expect(page.locator(".state-error")).toContainText("质保到期不能早于质保开始");
    await expect(page).toHaveURL(/\/overview\/edit/);
  });

  test("只读观察者看不到编辑入口，直连被拦", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/overview");
    await expect(page.getByRole("link", { name: "编辑项目" })).toHaveCount(0);
    await page.goto("/overview/edit");
    await expect(page).toHaveURL(/\/overview\?denied=edit/);
  });
});
