import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("项目总览", () => {
  test("展示 8 个项目与聚合指标", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio");
    // 其它用例会新建项目，这里只校验计数存在且不少于种子的 8 个
    await expect(page.locator(".page-title")).toContainText(/\d+ 个项目/);
    const projectCount = Number((await page.locator(".page-title").innerText()).match(/(\d+) 个项目/)?.[1] ?? 0);
    expect(projectCount).toBeGreaterThanOrEqual(8);
    // 行数应与标题里的项目数一致（其它用例可能新增项目）
    expect(await page.locator("tbody tr").count()).toBe(projectCount);
    await expect(page.locator("tbody")).toContainText("滨江智慧园区");
    await expect(page.locator("tbody")).toContainText("已过保");
  });

  test("质保状态由到期日推导", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio");
    const row = page.locator("tbody tr").filter({ hasText: "PRJ-2025-032" });
    await expect(row).toContainText(/过保|临期|在保/);
  });
});

test.describe("概览", () => {
  test("展示健康度、KPI、里程碑与动态", async ({ page }) => {
    await login(page);
    await page.goto("/overview");
    await expect(page.locator(".page-title")).toContainText("概览");
    await expect(page.locator(".kpi")).toHaveCount(4);
    await expect(page.locator(".card-title").filter({ hasText: "近期里程碑" })).toBeVisible();
    await expect(page.locator(".card-title").filter({ hasText: "最近动态" })).toBeVisible();
  });
});

test.describe("成员 / 文档 / 维保", () => {
  test("成员页展示 6 人与权限矩阵", async ({ page }) => {
    await login(page);
    await page.goto("/members");
    await expect(page.locator(".page-title")).toContainText(/\d+ 人/);
    const memberCount = Number((await page.locator(".page-title").innerText()).match(/(\d+) 人/)?.[1] ?? 0);
    expect(memberCount).toBeGreaterThanOrEqual(6);
    await expect(page.locator("tbody").first()).toContainText("周维");
    await expect(page.getByText("关闭漏洞").first()).toBeVisible();
    // 矩阵与实现一致：成员列 = 项目经理列，观察者不可
    const row = page.locator("tr").filter({ hasText: "编辑工作包" }).first();
    await expect(row.locator("td").nth(1)).toHaveText("●");
    await expect(row.locator("td").nth(2)).toHaveText("●");
    await expect(row.locator("td").nth(3)).toHaveText("—");
  });

  test("文档库按分类分组", async ({ page }) => {
    await login(page);
    await page.goto("/docs");
    await expect(page.locator(".card-title").filter({ hasText: "设计" })).toBeVisible();
    await expect(page.getByText("总体架构与接口方案 v1.0")).toBeVisible();
  });

  test("维保台账展示质保状态（不含工单）", async ({ page }) => {
    await login(page);
    await page.goto("/warranty");
    await expect(page.locator(".page-title")).toContainText("维保管理");
    await expect(page.locator("tbody").first()).toContainText(/过保|临期|在保/);
    // 「维保工单」已移除，页面不再出现工单区块
    await expect(page.locator(".card-title").filter({ hasText: "维保工单" })).toHaveCount(0);
  });
});
