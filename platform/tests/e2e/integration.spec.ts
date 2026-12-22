import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("通知通道配置", () => {
  test("保存 Webhook 配置并启用，密钥不回显", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=notify");
    const card = page.locator(".card").filter({ hasText: "通知通道" });
    // 只有正式发送类型，不再有模拟选项和启用开关
    await expect(card.locator('select[name="channel"]')).not.toContainText("模拟");
    await expect(card.locator('input[name="enabled"]')).toHaveCount(0);
    await card.locator('select[name="channel"]').selectOption("webhook");
    // Webhook 通道不应出现 API Key 字段
    await expect(card.locator('input[name="resendKey"]')).toHaveCount(0);
    await card.locator('input[name="webhookUrl"]').fill("http://127.0.0.1:9/hook");
    await card.getByRole("button", { name: "保存配置" }).click();
    await expect(card).toContainText("通道配置已保存", { timeout: 8000 });
    await page.reload();
    await expect(page.locator(".card").filter({ hasText: "通知通道" })).toContainText("已启用 · webhook");
  });

  test("Resend 密钥保存后只显示已配置", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=notify");
    const card = page.locator(".card").filter({ hasText: "通知通道" });
    await card.locator('select[name="channel"]').selectOption("resend");
    // 邮件通道才显示 API Key
    await expect(card.locator('input[name="resendKey"]')).toBeVisible();
    await card.locator('input[name="resendKey"]').fill("re_test_key_123456");
    await card.getByRole("button", { name: "保存配置" }).click();
    await expect(card).toContainText("通道配置已保存", { timeout: 8000 });
    await page.reload();
    const again = page.locator(".card").filter({ hasText: "通知通道" });
    await expect(again).toContainText("已配置");
    // 页面不应出现明文密钥
    const html = await page.content();
    expect(html).not.toContain("re_test_key_123456");
  });

  test("测试消息失败会记录原因", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=notify");
    const card = page.locator(".card").filter({ hasText: "通知通道" });
    await card.getByRole("button", { name: "发送测试消息" }).click();
    await expect(card.locator(".state-error")).toContainText(/测试失败|请先保存/, { timeout: 10000 });
  });

  test("非管理员不能保存通道配置", async ({ page }) => {
    await login(page, "member");
    await page.goto("/admin?x=1");
    await expect(page).toHaveURL(/dashboard\?denied=admin/);
  });
});
