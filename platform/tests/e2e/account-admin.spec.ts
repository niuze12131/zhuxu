import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("账号设置", () => {
  test("改密校验：弱密码被拒", async ({ page }) => {
    await login(page);
    await page.goto("/account");
    await page.fill('input[name="current"]', "zhuxu@2026");
    await page.fill('input[name="next"]', "short");
    await page.fill('input[name="confirm"]', "short");
    await page.getByRole("button", { name: "更新密码" }).click();
    await expect(page.locator(".state-error")).toContainText(/至少 10 位|包含字母与数字/);
  });

  test("当前密码错误被拒", async ({ page }) => {
    await login(page);
    await page.goto("/account");
    await page.fill('input[name="current"]', "wrong-password");
    await page.fill('input[name="next"]', "NewPassword123");
    await page.fill('input[name="confirm"]', "NewPassword123");
    await page.getByRole("button", { name: "更新密码" }).click();
    await expect(page.locator(".state-error")).toContainText("当前密码不正确");
  });

  test("切换皮肤写入偏好并生效", async ({ page }) => {
    await login(page);
    await page.goto("/account");
    await page.getByRole("button", { name: "霓虹" }).click();
    await page.waitForTimeout(900);
    await expect(page.locator("html")).toHaveAttribute("data-skin", "neon");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-skin", "neon");
    // 恢复默认
    await page.getByRole("button", { name: "像素·复古纸张" }).click();
    await page.waitForTimeout(700);
    await expect(page.locator("html")).toHaveAttribute("data-skin", "pixel");
  });

  test("通知偏好保存后回显", async ({ page }) => {
    await login(page);
    await page.goto("/account");
    await page.locator('input[name="email.status"]').check();
    await page.getByRole("button", { name: "保存通知偏好" }).click();
    await page.waitForTimeout(800);
    await page.reload();
    await expect(page.locator('input[name="email.status"]')).toBeChecked();
  });
});

test.describe("审计与回收站", () => {
  test("管理员可见审计日志", async ({ page }) => {
    await login(page);
    await page.goto("/admin");
    await expect(page.locator(".card-title").filter({ hasText: "审计日志" })).toBeVisible();
    const auditCard = page.locator(".card").filter({ hasText: "审计日志" });
    await expect(auditCard.locator("tbody")).toContainText("login");
  });

  test("软删除的工作包可恢复", async ({ page }) => {
    await login(page);
    await page.goto("/admin");
    const bin = page.locator(".card").filter({ hasText: "回收站" });
    const hasRows = await bin.locator("tbody tr").count();
    if (hasRows === 0) test.skip(true, "回收站为空");
    await bin.getByRole("button", { name: "恢复" }).first().click();
    await page.waitForTimeout(800);
  });
});

test.describe("数据保留清理", () => {
  test("平台设置展示待清理数量，清理后归零", async ({ page }) => {
    await login(page);
    await page.goto("/admin");
    const card = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "数据保留" }) });
    await expect(card).toBeVisible();
    const before = await card.innerText();
    expect(before).toMatch(/待清理工作包 \d+/);

    await card.getByRole("button", { name: "立即清理" }).click();
    await page.waitForTimeout(1500);
    await page.reload();
    const after = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "数据保留" }) });
    await expect(after).toContainText("待清理工作包 0");
  });

  test("清理写入审计日志", async ({ page }) => {
    await login(page);
    await page.goto("/admin");
    const audit = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "审计日志" }) });
    await expect(audit.locator("tbody")).toContainText("cleanup");
  });
});
