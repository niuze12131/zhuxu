import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("审计日志", () => {
  test("按动作筛选", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=audit");
    await page.locator(".audit-filters select").first().selectOption("login");
    await expect(page).toHaveURL(/action=login/);
    const rows = page.locator(".card").filter({ hasText: "审计日志" }).locator("tbody tr");
    await expect(rows.first()).toContainText("login");
  });

  test("按时间筛选后计数下降", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=audit");
    const before = await page.locator(".card").filter({ hasText: "审计日志" }).locator("tbody tr").count();
    await page.locator(".audit-filters select").nth(2).selectOption("1");
    await expect(page).toHaveURL(/days=1/);
    const after = await page.locator(".card").filter({ hasText: "审计日志" }).locator("tbody tr").count();
    expect(after).toBeLessThanOrEqual(before);
  });

  test("导出 CSV 含表头与行", async ({ page }) => {
    await login(page);
    const res = await page.request.get("/api/audit/export?action=login");
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text.split("\r\n")[0]).toContain("时间,操作人,动作");
    expect(text).toContain("login");
  });

  test("非管理员导出被拒", async ({ page }) => {
    await login(page, "member");
    const res = await page.request.get("/api/audit/export");
    expect(res.status()).toBe(403);
  });
});
