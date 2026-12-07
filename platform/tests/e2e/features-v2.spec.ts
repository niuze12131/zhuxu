import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("项目模板可选", () => {
  test("新建项目可选轻量模板，只生成对应阶段", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio/new");
    await expect(page.locator(".tpl-card")).toHaveCount(3);
    await page.locator(".tpl-card").filter({ hasText: "轻量" }).click();
    await page.fill('input[name="name"]', "E2E 轻量模板项目");
    await page.fill('input[name="client"]', "某甲方");
    await page.getByRole("button", { name: "创建项目" }).click();
    await page.waitForURL(/\/portfolio\?created=\d+/, { timeout: 10_000 });

    await page.goto("/work-packages");
    const body = await page.locator("tbody").innerText();
    expect(body).toContain("阶段：启动");
    expect(body).toContain("阶段：实施");
    expect(body).toContain("阶段：验收");
    expect(body).not.toContain("阶段：设计");
    expect(body).not.toContain("阶段：采购");

    // 编辑项目页显示模板并可补齐
    await page.goto("/overview/edit");
    await expect(page.locator(".card").filter({ hasText: "阶段模板" })).toContainText("当前：轻量");
    await expect(page.getByRole("button", { name: "补齐缺失阶段" })).toBeVisible();
  });
});

test.describe("风险矩阵", () => {
  test("5×5 矩阵可点击格子筛选明细", async ({ page }) => {
    await login(page);
    await page.goto("/risks?view=matrix");
    await expect(page.locator(".matrix-cell")).toHaveCount(25);

    const cell = page.locator(".matrix-cell").filter({ has: page.locator("b") }).first();
    await expect(cell).toBeVisible();
    await cell.click();
    await expect(page).toHaveURL(/prob=\d+&impact=\d+/);
    await expect(page.locator(".card-title").filter({ hasText: /概率 \d+ × 影响 \d+/ })).toBeVisible();
  });
});

test.describe("交付物与文档库联动", () => {
  test("交付物可关联已有文档，文档页显示所属交付物", async ({ page }) => {
    await login(page);
    await page.goto("/deliverables/new");
    await page.waitForTimeout(300);
    await page.fill('input[name="title"]', "E2E 材料交付物");
    await page.getByRole("button", { name: "创建交付物" }).click();
    await page.waitForURL(/\/deliverables(\?created=1)?$/, { timeout: 10_000 });
    await page.getByRole("link", { name: "E2E 材料交付物", exact: true }).first().click();
    await page.waitForURL(/\/deliverables\/\d+$/, { timeout: 10_000 });

    const select = page.locator(".card").filter({ hasText: "验收支撑材料" }).locator('select[name="documentId"]');
    await select.selectOption({ index: 1 });
    await page.getByRole("button", { name: "关联", exact: true }).click();
    const panel = page.locator(".card").filter({ hasText: "验收支撑材料" });
    await expect(panel).toContainText("1 份文档");

    await panel.locator("a.sm").first().click();
    await expect(page).toHaveURL(/\/docs\/\d+/, { timeout: 10_000 });
    await expect(page.getByText("所属交付物")).toBeVisible();
    await expect(page.locator("body")).toContainText("E2E 材料交付物");
  });
});

test.describe("漏洞趋势", () => {
  test("趋势视图包含图表与月度明细", async ({ page }) => {
    await login(page);
    await page.goto("/vulns?view=trend");
    await expect(page.locator(".page-title")).toContainText("漏洞登记");
    await expect(page.getByRole("img", { name: "漏洞趋势图" })).toBeVisible();
    await expect(page.locator(".card-title").filter({ hasText: "月度明细" })).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(6);
  });
});

test.describe("周报定时配置", () => {
  test("管理员可开启自动生成并保存星期/时间", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=org");
    const form = page.locator("form").filter({ hasText: "自动生成周报" });
    await form.locator('select[name="weeklyAutoEnabled"]').selectOption("1");
    await form.locator('select[name="weeklyAutoWeekday"]').selectOption("5");
    await form.locator('input[name="weeklyAutoTime"]').fill("09:30");
    await form.getByRole("button", { name: /保存/ }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator('select[name="weeklyAutoEnabled"]')).toHaveValue("1");
    await expect(page.locator('select[name="weeklyAutoWeekday"]')).toHaveValue("5");
    await expect(page.locator('input[name="weeklyAutoTime"]')).toHaveValue("09:30");

    // 还原
    await page.locator('select[name="weeklyAutoEnabled"]').selectOption("0");
    await page.getByRole("button", { name: /保存/ }).click();
    await page.waitForTimeout(600);
  });
});
