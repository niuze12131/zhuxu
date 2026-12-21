import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("到期提醒", () => {
  test("九类来源聚合、分桶渲染并可跳转", async ({ page }) => {
    await login(page);
    await page.goto("/reminders");
    await expect(page.locator(".page-title")).toContainText("共");
    await expect(page.locator(".dash-summary")).toBeVisible();
    const buckets = page.locator(".rem-bucket");
    await expect(buckets.first()).toBeVisible();
    expect(await buckets.count()).toBeGreaterThanOrEqual(3);
    await expect(page.locator(".rem-row").first()).toBeVisible();
  });

  test("提醒项可点进对应对象", async ({ page }) => {
    await login(page);
    await page.goto("/reminders");
    const link = page.locator(".rem-row .rem-main a").first();
    const href = await link.getAttribute("href");
    await link.click();
    await expect(page).toHaveURL(new RegExp(href!.replace(/[/?]/g, "\\$&")));
  });
});

test.describe("提醒稍后", () => {
  test("稍后 1 天后默认列表不再出现，「全部」里仍可见并可恢复", async ({ page }) => {
    await login(page);
    await page.goto("/reminders");
    const row = page.locator(".rem-row").filter({ hasText: "WP-0112" }).first();
    await expect(row).toBeVisible();

    await row.locator('select[name="days"]').selectOption("1");
    await row.getByRole("button", { name: "稍后" }).click();
    await expect(page.locator(".flash-toast")).toContainText("已稍后 1 天", { timeout: 5_000 });

    await page.reload();
    await expect(page.locator(".rem-row").filter({ hasText: "WP-0112" })).toHaveCount(0);
    await expect(page.locator(".page-sub")).toContainText("稍后 1 条");

    await page.goto("/reminders?showIgnored=1");
    const back = page.locator(".rem-row").filter({ hasText: "WP-0112" }).first();
    await expect(back).toBeVisible();
    await back.getByRole("button", { name: "忽略" }).click();
    await expect(page.locator(".flash-toast")).toContainText("已忽略", { timeout: 5_000 });
    await page.reload();
    const restored = page.locator(".rem-row").filter({ hasText: "WP-0112" }).first();
    await restored.getByRole("button", { name: "恢复" }).click();
    await expect(page.locator(".flash-toast")).toContainText("已恢复", { timeout: 5_000 });
  });
});

test.describe("提醒忽略", () => {
  test("忽略一条提醒后默认列表不再出现，可恢复", async ({ page }) => {
    await login(page);
    await page.goto("/reminders");
    const row = page.locator(".rem-row").filter({ hasText: "WP-0112" }).first();
    await expect(row).toBeVisible();

    await row.getByRole("button", { name: "忽略" }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator(".rem-row").filter({ hasText: "WP-0112" })).toHaveCount(0);

    await page.goto("/reminders?showIgnored=1");
    const restored = page.locator(".rem-row").filter({ hasText: "WP-0112" }).first();
    await expect(restored).toBeVisible();
    await restored.getByRole("button", { name: "恢复" }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator(".rem-row").filter({ hasText: "WP-0112" }).first()).toBeVisible();
  });
});
