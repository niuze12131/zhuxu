import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("项目总览", () => {
  test("展示 8 个项目与聚合指标", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio");
    // 其它用例会新建项目，这里只校验计数存在且不少于种子的 8 个
    await expect(page.locator(".page-title")).toContainText(/\d+ 个项目/);
    await expect(page.locator(".pf-stats")).toBeVisible();
    await expect(page.locator(".pf-table")).toBeVisible();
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
  test("展示项目简报：进度、阶段、需要处理、里程碑与动态", async ({ page }) => {
    await login(page);
    await page.goto("/overview");
    // 页头现在是项目名（不再是「概览」）
    await expect(page.locator(".page-title")).toContainText("滨江智慧园区");
    await expect(page.locator(".page-title .badge").first()).toBeVisible();
    await expect(page.locator(".ov3-hero")).toContainText("整体进度");
    await expect(page.locator(".ov3-facts")).toContainText("交付物");
    await expect(page.locator(".ov3-stages")).toBeVisible();
    await expect(page.getByRole("heading", { name: "需要处理" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "里程碑" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "最近活动" })).toBeVisible();
    // 页头不再有「时间线 / 查看周报」按钮；项目档案（含编辑项目）在页头下方
    await expect(page.locator(".page-head").getByRole("link", { name: "查看周报" })).toHaveCount(0);
    await expect(page.locator(".page-head").getByRole("link", { name: "时间线", exact: true })).toHaveCount(0);
    await expect(page.locator(".ov3-meta")).toContainText("项目经理");
    await expect(page.locator(".ov3-meta")).toContainText("编辑项目");
    // 有数据的项目：在办工作包清单也要出现
    await expect(page.getByRole("heading", { name: "工作包" })).toBeVisible();
  });

  test("空项目不渲染空板块，只显示工作包与动态", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio/new");
    await page.fill('input[name="name"]', "E2E 概览空项目");
    await page.fill('input[name="client"]', "某甲方");
    await page.getByRole("button", { name: "创建项目" }).click();
    await page.waitForURL(/\/portfolio\?created=\d+/, { timeout: 10_000 });

    await page.goto("/overview");
    await expect(page.locator(".ov3-hero")).toBeVisible();
    // 没有阶段 / 里程碑 / 交付物 / 风险 → 对应板块与摘要都不渲染
    await expect(page.getByRole("heading", { name: "阶段" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "里程碑" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "需要处理" })).toHaveCount(0);
    await expect(page.locator(".ov3-facts")).toHaveCount(0);
    await expect(page.locator(".ov3-stages")).toHaveCount(0);
    // 但工作包与最近活动一定在，且给出空态
    await expect(page.getByRole("heading", { name: "工作包" })).toBeVisible();
    await expect(page.locator(".ov3-empty")).toContainText("还没有工作包");
    await expect(page.getByRole("heading", { name: "最近活动" })).toBeVisible();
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
    await expect(page.locator(".dash-summary")).toBeVisible();
    await expect(page.locator("tbody").first()).toContainText(/过保|临期|在保/);
    // 「维保工单」已移除，页面不再出现工单区块
    await expect(page.locator(".card-title").filter({ hasText: "维保工单" })).toHaveCount(0);
  });
});
