import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const CREATE_PAGES = [
  "/work-packages/new",
  "/portfolio/new",
  "/risks/new",
  "/vulns/new",
  "/reqbug/new",
  "/deliverables/new",
  "/docs/new",
  "/meetings/new",
  "/forum/new",
  "/overview/edit",
];

test.describe("统一表单页", () => {
  test("新建/编辑表单都在居中表单壳里，主操作吸底", async ({ page }) => {
    await login(page);
    for (const url of CREATE_PAGES) {
      await page.goto(url);
      await page.waitForLoadState("networkidle");
      await expect(page.locator(".form-shell .set-form"), url).toBeVisible();
      const actions = page.locator(".form-shell .set-form > .set-actions").last();
      await expect(actions, url).toBeVisible();
      expect(await actions.evaluate((el) => getComputedStyle(el).position), url).toBe("sticky");
      const primary = await actions.locator(":scope > .btn.btn-primary").count();
      expect(primary, url).toBeGreaterThan(0);
      // 主按钮在 DOM/视觉顺序上靠右：允许通过 CSS order 实现
      const order = await actions.locator(":scope > .btn.btn-primary").first().evaluate((el) => getComputedStyle(el).order);
      expect(Number(order), url).toBeGreaterThan(0);
    }
  });

  test("账号与平台设置表单也使用统一字段与操作条", async ({ page }) => {
    await login(page);
    await page.goto("/account?tab=security");
    await expect(page.locator(".set-form > .set-actions").filter({ hasText: "更新密码" })).toBeVisible();
    await page.goto("/admin?tab=org");
    await expect(page.locator(".set-form > .set-actions").filter({ hasText: "保存组织信息" })).toBeVisible();
    await page.goto("/admin?tab=notify");
    await expect(page.locator(".set-form > .set-actions").filter({ hasText: "保存配置" })).toBeVisible();
  });

  test("工作包类型/状态是可键盘操作的单选圆片", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/new");
    await expect(page.getByRole("radiogroup", { name: "类型" }).locator("label.fs-chip")).toHaveCount(3);
    await expect(page.getByRole("radiogroup", { name: "状态" }).locator("label.fs-chip")).toHaveCount(4);
    await page.locator('input[name="typeCode"][value="milestone"]').check();
    await expect(page.locator('input[name="typeCode"][value="milestone"]')).toBeChecked();
  });
});
