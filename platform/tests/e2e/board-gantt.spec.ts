import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("看板", () => {
  test("工作包视图四列齐全，卡片数与标题一致", async ({ page }) => {
    await login(page);
    await page.goto("/board");
    await expect(page.locator(".board-col")).toHaveCount(4);
    const cards = page.locator(".bcard");
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThanOrEqual(19);
    await expect(page.locator(".page-title")).toContainText(/\d+ 张卡片/);
  });

  test("登记事项视图合并三本台账", async ({ page }) => {
    await login(page);
    await page.goto("/board?view=reg");
    await expect(page.locator(".board-col")).toHaveCount(4);
    await expect(page.locator(".bcard")).toContainText(["漏洞", "需求"]);
    await expect(page.locator("tbody")).toHaveCount(0);
  });

  test("卡片可拖拽改状态", async ({ page }) => {
    await login(page);
    await page.goto("/board");
    const card = page.locator(".bcard").filter({ hasText: "WP-0132" });
    await expect(card).toContainText("未开始");
    const target = page.locator(".board-col").nth(1);
    await card.dragTo(target);
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator(".bcard").filter({ hasText: "WP-0132" })).toContainText("进行中");
  });
});

test.describe("时间线", () => {
  test("工作包视图渲染条形与月份刻度", async ({ page }) => {
    await login(page);
    await page.goto("/gantt");
    await expect(page.locator(".page-title")).toContainText(/\d+ 条工作包/);
    await expect(page.getByText("8月")).toBeVisible();
  });

  test("月份刻度按东八区显示且不重叠", async ({ page }) => {
    await login(page);
    await page.waitForTimeout(1000);
    await page.locator(".switch-btn").click();
    await page.getByRole("menuitem", { name: /园区能耗监测二期/ }).click();
    await expect(page.locator(".switch-name")).toContainText("园区能耗监测二期");
    await page.goto("/gantt");

    const labels = page.locator("[data-month]");
    await expect(labels.first()).toHaveText("12月");
    const boxes = await labels.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    expect(boxes.length).toBeGreaterThanOrEqual(6);
    const xs = boxes.map((b) => Math.round(b.x));
    expect(new Set(xs).size).toBe(xs.length);
  });

  test("登记事项视图只显示台账区间条", async ({ page }) => {
    await login(page);
    await page.goto("/gantt?scope=reg");
    await expect(page.locator(".page-title")).toContainText("条登记事项");
    await expect(page.getByRole("link", { name: /工作包/ }).first()).toBeVisible();
  });
});

test.describe("看板拖拽权限", () => {
  test("观察者卡片不可拖动，也没有推进按钮", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/board");
    const movable = await page.locator(".bcard.is-movable").count();
    expect(movable).toBe(0);
    await expect(page.getByRole("button", { name: /推进到/ })).toHaveCount(0);
  });

  test("登记事项视图为只读看板", async ({ page }) => {
    await login(page);
    await page.goto("/board?view=reg");
    expect(await page.locator(".bcard.is-movable").count()).toBe(0);
  });
});
