import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("12 阶段模板", () => {
  test("不勾选则空项目；勾选后一次性生成 12 个阶段", async ({ page }) => {
    await login(page);

    // 1) 不勾选：创建空项目
    await page.goto("/portfolio/new");
    await expect(page.locator(".tpl-steps")).toContainText("项目调研");
    await expect(page.locator(".tpl-steps")).toContainText("后期维护");
    await page.fill('input[name="name"]', "E2E 空项目");
    await page.fill('input[name="client"]', "某甲方");
    await page.getByRole("button", { name: "创建项目" }).click();
    await page.waitForURL(/\/portfolio\?created=\d+/, { timeout: 10_000 });
    await page.goto("/work-packages");
    await expect(page.locator("tbody")).not.toContainText("阶段：");

    // 2) 勾选：生成 12 个阶段
    await page.goto("/portfolio/new");
    await page.waitForLoadState("networkidle");
    await page.locator(".tpl-switch").click();
    await expect(page.locator('input[name="useTemplate"]')).toBeChecked();
    await page.fill('input[name="name"]', "E2E 12阶段项目");
    await page.fill('input[name="client"]', "某甲方");
    await page.getByRole("button", { name: "创建项目" }).click();
    await page.waitForURL(/\/portfolio\?created=\d+/, { timeout: 10_000 });
    await page.goto("/work-packages");
    const body = await page.locator("tbody").innerText();
    for (const name of ["01_项目调研", "06_会议周报", "12_后期维护"]) expect(body).toContain(`阶段：${name}`);
    await expect(page.locator("tbody tr").filter({ hasText: "阶段：" })).toHaveCount(12);

    // 阶段创建时不排期：开始/截止为空
    const first = page.locator("tbody tr").filter({ hasText: "01_项目调研" }).first();
    await expect(first.locator("td").nth(6)).toHaveText("—");
    await expect(first.locator("td").nth(7)).toHaveText("—");

    // 详情里可以后补日期；两个都空也能保存（经列表预览抽屉进入详情）
    await first.locator("a").first().click();
    await page.getByRole("link", { name: "打开完整页面" }).click();
    await expect(page).toHaveURL(/\/work-packages\/\d+$/, { timeout: 10_000 });
    await expect(page.locator('.page-sub')).toContainText("未排期");
    await expect(page.locator('input[name="startDate"]')).toHaveValue("");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("工作包已保存", { timeout: 5_000 });

    // 编辑项目页：显示模板并可补齐缺失阶段
    await page.goto("/overview/edit");
    const panel = page.locator(".card").filter({ hasText: "阶段模板" });
    await expect(panel).toContainText("标准 12 阶段");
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
