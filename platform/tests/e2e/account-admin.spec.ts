import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("账号设置", () => {
  test("改密校验：弱密码被拒", async ({ page }) => {
    await login(page);
    await page.goto("/account?tab=security");
    await page.fill('input[name="current"]', "zhuxu@2026");
    await page.fill('input[name="next"]', "short");
    await page.fill('input[name="confirm"]', "short");
    await page.getByRole("button", { name: "更新密码" }).click();
    await expect(page.locator(".state-error")).toContainText(/至少 10 位|包含字母与数字/);
  });

  test("当前密码错误被拒", async ({ page }) => {
    await login(page);
    await page.goto("/account?tab=security");
    await page.fill('input[name="current"]', "wrong-password");
    await page.fill('input[name="next"]', "NewPassword123");
    await page.fill('input[name="confirm"]', "NewPassword123");
    await page.getByRole("button", { name: "更新密码" }).click();
    await expect(page.locator(".state-error")).toContainText("当前密码不正确");
  });

  test("切换皮肤写入偏好并生效", async ({ page }) => {
    await login(page);
    await page.goto("/account?tab=appearance");
    await page.getByRole("button", { name: "霓虹" }).click();
    await page.waitForTimeout(900);
    await expect(page.locator("html")).toHaveAttribute("data-skin", "neon");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-skin", "neon");

    // 圣诞皮肤
    await page.getByRole("button", { name: "圣诞 · 松林红金" }).click();
    await page.waitForTimeout(900);
    await expect(page.locator("html")).toHaveAttribute("data-skin", "christmas");
    await page.goto("/dashboard");
    await expect(page.locator(".xmas-banner")).toBeVisible();
    await expect(page.locator(".xh-deco").first()).toBeVisible();
    await page.goto("/account?tab=appearance");

    // 恢复默认
    await page.getByRole("button", { name: "像素·复古纸张" }).click();
    await page.waitForTimeout(700);
    await expect(page.locator("html")).toHaveAttribute("data-skin", "pixel");
  });

  test("通知偏好保存后回显", async ({ page }) => {
    await login(page);
    await page.goto("/account?tab=notify");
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
    await page.goto("/admin?tab=audit");
    await expect(page.locator(".card-title").filter({ hasText: "审计日志" })).toBeVisible();
    const auditCard = page.locator(".card").filter({ hasText: "审计日志" });
    await expect(auditCard.locator("tbody")).toContainText("login");
  });

  test("软删除的工作包可恢复", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=trash");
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
    await page.goto("/admin?tab=trash");
    const card = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "数据保留" }) });
    await expect(card).toBeVisible();
    await expect(card).toContainText("待清理工作包");
    await expect(card).toContainText("待清理文档");

    await card.getByRole("button", { name: "立即清理" }).click();
    await page.waitForTimeout(1500);
    await page.reload();
    const after = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "数据保留" }) });
    const rows = await after.locator(".acct-row").allInnerTexts();
    const wpRow = rows.find((r) => r.includes("待清理工作包")) ?? "";
    expect(wpRow.replace(/\s/g, "")).toContain("待清理工作包0");
  });

  test("清理写入审计日志", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=audit");
    const audit = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "审计日志" }) });
    await expect(audit.locator("tbody")).toContainText("cleanup");
  });
});

test.describe("账户设备管理", () => {
  test("设备列表折叠并支持退出其他所有设备", async ({ page, browser }) => {
    await login(page);
    // 再开一个会话，确保不止一台
    const ctx = await browser.newContext();
    const other = await ctx.newPage();
    await login(other);
    await other.close();

    await page.goto("/account?tab=security");
    const card = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "登录设备" }) });
    await expect(card).toContainText("显示最近");
    const rows = card.locator(".card-body > div");
    expect(await rows.count()).toBeLessThanOrEqual(9);

    await card.getByRole("button", { name: "退出其他所有设备" }).click();
    await page.waitForTimeout(1200);
    await page.reload();
    const again = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "登录设备" }) });
    await expect(again).toContainText("共 1 台");
    await ctx.close();
  });
});
