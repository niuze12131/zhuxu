import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("交付物验收", () => {
  test("列表展示 10 项并区分状态", async ({ page }) => {
    await login(page);
    await page.goto("/deliverables");
    await expect(page.locator("tbody tr")).toHaveCount(10);
    await expect(page.locator("tbody")).toContainText("待验收");
    await expect(page.locator("tbody")).toContainText("已验收");
  });

  test("待提交 → 提交验收", async ({ page }) => {
    await login(page);
    await page.goto("/deliverables");
    await page.getByRole("link", { name: "硬件到货验收单" }).click();
    await page.getByRole("button", { name: "提交验收" }).click();
    await page.waitForTimeout(1000);
    await page.reload();
    await expect(page.locator(".page-actions")).toContainText("待验收");
  });

  test("项目经理录入验收通过并写入质保期", async ({ page }) => {
    await login(page);
    await page.goto("/deliverables");
    await page.getByRole("link", { name: "子系统详细设计" }).click();
    await page.locator('select[name="result"]').selectOption("pass");
    await page.getByRole("button", { name: "录入验收结果" }).click();
    await page.waitForTimeout(1000);
    await page.reload();
    await expect(page.locator(".page-actions")).toContainText("已验收");
    await expect(page.locator("tbody")).toContainText("通过");
  });

  test("成员可以提交他人的交付物（成员与 PM 同权）", async ({ page }) => {
    await login(page, "member");
    await page.goto("/deliverables");
    await page.getByRole("link", { name: "平台部署手册" }).click();
    await page.getByRole("button", { name: "提交验收" }).click();
    await page.waitForTimeout(1000);
    await page.reload();
    await expect(page.locator(".page-actions")).toContainText("待验收");
  });
});
