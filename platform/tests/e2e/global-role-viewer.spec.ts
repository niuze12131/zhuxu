import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("全局角色（含只读观察者）", () => {
  test("平台设置的全局角色有三种：项目经理/成员/只读观察者", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=members");
    const opts = await page.locator('select[name="globalRole"]').first().locator("option").allInnerTexts();
    expect(opts).toEqual(["项目经理", "成员", "只读观察者"]);
  });

  test("把成员设为只读观察者后，项目内角色变为只读观察者", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=members");
    const row = page.locator("tbody tr").filter({ hasText: "何静" }).first();
    await row.locator('select[name="globalRole"]').selectOption("viewer");
    await row.getByRole("button", { name: "保存" }).click();
    await page.waitForTimeout(1200);

    await page.goto("/members");
    const memberRow = page.locator("tbody tr").filter({ hasText: "何静" }).first();
    await expect(memberRow).toContainText("只读观察者");

    // 还原
    await page.goto("/admin?tab=members");
    const back = page.locator("tbody tr").filter({ hasText: "何静" }).first();
    await back.locator('select[name="globalRole"]').selectOption("member");
    await back.getByRole("button", { name: "保存" }).click();
    await page.waitForTimeout(1000);
  });

  test("成员可拖项目内任意卡片，观察者一张都不能拖", async ({ browser }) => {
    const memberCtx = await browser.newContext();
    const member = await memberCtx.newPage();
    await login(member, "member");
    await member.goto("/board");
    const total = await member.locator(".bcard").count();
    const movable = await member.locator(".bcard.is-movable").count();
    expect(total).toBeGreaterThan(0);
    expect(movable).toBe(total);
    await memberCtx.close();

    const viewerCtx = await browser.newContext();
    const viewer = await viewerCtx.newPage();
    await login(viewer, "viewer");
    await viewer.goto("/board");
    expect(await viewer.locator(".bcard.is-movable").count()).toBe(0);
    await viewerCtx.close();
  });
});

test.describe("管理员可改自己的全局角色", () => {
  test("自己那一行也有角色下拉，可改并生效", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=members");
    const selfRow = page.locator("tbody tr").filter({ hasText: "（我）" }).first();
    const sel = selfRow.locator('select[name="globalRole"]');
    await expect(sel).toBeVisible();

    const before = await sel.inputValue();
    await sel.selectOption("member");
    await selfRow.getByRole("button", { name: "保存" }).click();
    await page.waitForTimeout(1200);

    await page.reload();
    await expect(page.locator("tbody tr").filter({ hasText: "（我）" }).first().locator('select[name="globalRole"]')).toHaveValue("member");

    // 还原
    const back = page.locator("tbody tr").filter({ hasText: "（我）" }).first();
    await back.locator('select[name="globalRole"]').selectOption(before);
    await back.getByRole("button", { name: "保存" }).click();
    await page.waitForTimeout(1000);
  });
});
