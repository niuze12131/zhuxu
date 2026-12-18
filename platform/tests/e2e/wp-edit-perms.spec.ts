import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("工作包属性编辑权限", () => {
  test("成员可以修改他人负责的工作包属性", async ({ page }) => {
    await login(page, "member");
    // WP-0132 负责人是陈默，林岚是普通成员
    await page.goto("/work-packages/14");
    await expect(page.locator('input[name="subject"]')).toBeVisible();
    await expect(page.locator('textarea[name="description"]')).toHaveCount(0);

    // 先置为进行中，再改完成度（未开始的完成度必须为 0）
    await page.locator('input[name="status"][value="in_progress"]').check();
    await page.fill('input[name="progress"]', "36");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("工作包已保存", { timeout: 5_000 });

    await page.reload();
    await expect(page.locator('input[name="progress"]')).toHaveValue("36");
  });

  test("备注可以登记多条并逐条删除", async ({ page }) => {
    await login(page, "member");
    await page.goto("/work-packages/14");
    const panel = page.locator(".card").filter({ hasText: "进展备注" }).first();

    await panel.locator('textarea[name="body"]').fill("第一条：接口已联调");
    await panel.getByRole("button", { name: "添加备注" }).click();
    await page.waitForTimeout(900);
    await panel.locator('textarea[name="body"]').fill("第二条：等待验收");
    await panel.getByRole("button", { name: "添加备注" }).click();
    await page.waitForTimeout(900);
    await page.reload();

    const again = page.locator(".card").filter({ hasText: "进展备注" }).first();
    await expect(again).toContainText("第一条：接口已联调");
    await expect(again).toContainText("第二条：等待验收");

    // 删除后只剩一条
    await again.getByRole("button", { name: "删除" }).first().click();
    await page.waitForTimeout(1000);
    await page.reload();
    await expect(page.locator(".card").filter({ hasText: "进展备注" }).first()).toHaveCount(1);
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

  test("观察者不能写备注", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/work-packages/14");
    const panel = page.locator(".card").filter({ hasText: "进展备注" }).first();
    await expect(panel).toContainText("只读观察者不能写备注");
    await expect(panel.locator('textarea[name="body"]')).toHaveCount(0);
  });
});

test.describe("详情页单列布局", () => {
  test("基础信息可编辑，没有独立属性卡", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/14");

    await expect(page.locator(".card-title").filter({ hasText: /^属性$/ })).toHaveCount(0);

    // 统一表单页：整页收进 980 表单壳，字段直接出现在分区里，不再有「基础信息」卡头
    await expect(page.locator(".form-shell")).toBeVisible();
    const basics = page.locator(".card").filter({ has: page.locator('input[name="subject"]') }).first();
    await expect(basics.locator('input[name="subject"]')).toBeVisible();
    await expect(basics.locator(".fs-sec-head").filter({ hasText: "工作包" })).toBeVisible();
    const width = await basics.evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(900);
    expect(width).toBeLessThanOrEqual(1000);
  });
});
