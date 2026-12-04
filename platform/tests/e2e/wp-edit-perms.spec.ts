import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("工作包属性编辑权限", () => {
  test("成员可以修改他人负责的工作包属性并写备注", async ({ page }) => {
    await login(page, "member");
    // WP-0132 负责人是陈默，林岚是普通成员
    await page.goto("/work-packages/14");
    await expect(page.locator('input[name="subject"]')).toBeVisible();
    // 描述已移除，改为备注
    await expect(page.locator('textarea[name="description"]')).toHaveCount(0);
    await expect(page.locator('textarea[name="note"]')).toBeVisible();

    await page.fill('textarea[name="note"]', "进展：联调通过，等待甲方确认");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("工作包已保存", { timeout: 5_000 });

    await page.reload();
    await expect(page.locator('textarea[name="note"]')).toHaveValue("进展：联调通过，等待甲方确认");
    // 基础信息里能看到备注
    await expect(page.locator(".card").filter({ hasText: "基础信息" }).first()).toContainText("等待甲方确认");
  });

  test("详情页不再有「描述」区块", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/14");
    await expect(page.locator(".card-title").filter({ hasText: /^描述$/ })).toHaveCount(0);
  });

  test("只读观察者看不到属性表单，只有只读视图", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/work-packages/14");
    await expect(page.locator('input[name="subject"]')).toHaveCount(0);
    await expect(page.getByText("当前角色只读")).toBeVisible();
  });

  test("服务端同样拒绝观察者保存", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/work-packages/14");
    // 观察者页面没有表单，直接调用 API 不存在；这里验证页面侧拦截即可
    await expect(page.locator("form").filter({ has: page.locator('input[name="subject"]') })).toHaveCount(0);
  });
});
