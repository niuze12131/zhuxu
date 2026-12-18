import { expect, test } from "@playwright/test";
import { login } from "./helpers";

async function createWp(page: import("@playwright/test").Page, subject: string, parentId?: number) {
  await page.goto(parentId ? `/work-packages/new?parent=${parentId}` : "/work-packages/new");
  await page.waitForTimeout(300);
  await page.fill('input[name="subject"]', subject);
  await page.getByRole("button", { name: "创建工作包", exact: true }).click();
  await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
  return Number(page.url().match(/work-packages\/(\d+)/)?.[1]);
}

async function markDone(page: import("@playwright/test").Page, id: number) {
  await page.goto(`/work-packages/${id}`);
  await page.waitForTimeout(300);
  await page.locator('input[name="status"][value="done"]').check();
  await page.fill('input[name="progress"]', "100");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.locator(".flash-toast")).toContainText("工作包已保存", { timeout: 5_000 });
}

test.describe("子工作包与自动完成", () => {
  test("列表页按父子层级缩进展示，详情页不放层级图", async ({ page }) => {
    await login(page);
    const parentId = await createWp(page, "层级列表-父");
    const childId = await createWp(page, "层级列表-子", parentId);

    await page.goto("/work-packages?q=层级列表");
    await page.waitForTimeout(300);
    const rows = page.locator("tbody tr");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText("层级列表-父");
    await expect(rows.nth(0).locator(".wp-tree")).toHaveCSS("padding-left", "0px");
    await expect(rows.nth(1)).toContainText("层级列表-子");
    await expect(rows.nth(1).locator(".wp-tree")).toHaveCSS("padding-left", "20px");
    await expect(rows.nth(1).locator(".wp-tree-branch")).toHaveText("└");

    // 详情页不再有层级图区块，但有父级链接
    await page.goto(`/work-packages/${parentId}`);
    await expect(page.locator(".hier")).toHaveCount(0);

    await page.goto(`/work-packages/${childId}`);
    await expect(page.locator(".kv-row")).toContainText("父级");
  });

  test("阶段下建任务：默认父级、阶段页任务列表、列表缩进", async ({ page }) => {
    await login(page);
    // 建阶段
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 阶段（关联）");
    await page.locator('input[name="typeCode"][value="phase"]').check();
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
    const phaseId = Number(page.url().match(/work-packages\/(\d+)/)?.[1]);

    await expect(page.getByRole("link", { name: "在此阶段下新建任务" })).toBeVisible();
    await page.getByRole("link", { name: "在此阶段下新建任务" }).click();
    await page.waitForTimeout(300);
    await expect(page.locator('select[name="parentId"]')).toHaveValue(String(phaseId));
    await page.fill('input[name="subject"]', "E2E 阶段任务");
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });

    await page.goto(`/work-packages/${phaseId}`);
    await expect(page.locator(".embed-block").filter({ hasText: "阶段下的任务" })).toContainText("E2E 阶段任务");

    // 列表树：任务缩进在阶段下面
    await page.goto("/work-packages?q=E2E 阶段");
    const rows = page.locator("tbody tr");
    await expect(rows.filter({ hasText: "E2E 阶段（关联）" })).toHaveCount(1);
    await expect(rows.filter({ hasText: "E2E 阶段任务" }).locator(".wp-tree")).toHaveCSS("padding-left", "20px");

    // 通用新建表单也能直接选所属阶段
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 直接挂阶段的任务");
    await page.locator('select[name="parentId"]').selectOption(String(phaseId));
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
    await expect(page.locator(".kv-row")).toContainText("父级");
  });

  test("通用新建页可选择任意工作包作为父级", async ({ page }) => {
    await login(page);
    const parentId = await createWp(page, "E2E 普通父任务");
    const parentCode = (await page.locator(".page-sub").innerText()).match(/WP-\d+/)?.[0] ?? "";

    await page.goto("/work-packages/new");
    const select = page.locator('select[name="parentId"]');
    await expect(select).toBeVisible();
    await select.selectOption({ label: `[任务] ${parentCode} E2E 普通父任务` });
    await page.fill('input[name="subject"]', "E2E 挂在任务下的子包");
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
    await expect(page.locator(".kv-row")).toContainText(parentCode);

    await page.goto(`/work-packages/${parentId}`);
    await expect(page.locator(".embed-block").filter({ hasText: "子工作包" })).toContainText("E2E 挂在任务下的子包");
  });

  test("已完成的父包新增子包后自动重开，子包完成后再次自动完成", async ({ page }) => {
    await login(page);
    // 建阶段
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 双向同步阶段");
    await page.locator('input[name="typeCode"][value="phase"]').check();
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
    const phaseId = Number(page.url().match(/work-packages\/(\d+)/)?.[1]);

    // 子包 A 完成 → 父包完成
    const a = await createWp(page, "E2E 子包 A（同步）", phaseId);
    await markDone(page, a);
    await page.goto(`/work-packages/${phaseId}`);
    await expect(page.locator(".page-sub")).toContainText("已完成");

    // 再新增子包 B（未完成）→ 父包自动重开
    await page.getByRole("link", { name: "在此阶段下新建任务" }).click();
    await page.waitForTimeout(300);
    await page.fill('input[name="subject"]', "E2E 子包 B（同步）");
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
    const b = Number(page.url().match(/work-packages\/(\d+)/)?.[1]);

    await page.goto(`/work-packages/${phaseId}`);
    await expect(page.locator(".page-sub")).toContainText("进行中");
    await expect(page.locator(".page-actions")).not.toContainText("已完成");

    // B 完成 → 父包再次完成
    await markDone(page, b);
    await page.goto(`/work-packages/${phaseId}`);
    await expect(page.locator(".page-sub")).toContainText("已完成");
  });

  test("子工作包全部完成时父工作包自动完成；编辑子包不会丢父级", async ({ page }) => {
    await login(page);
    const parentId = await createWp(page, "自动完成-父");
    const a = await createWp(page, "自动完成-子A", parentId);
    const b = await createWp(page, "自动完成-子B", parentId);

    await markDone(page, a);
    await page.goto(`/work-packages/${parentId}`);
    await expect(page.locator(".page-sub")).not.toContainText("已完成");

    await markDone(page, b);
    await page.goto(`/work-packages/${parentId}`);
    await expect(page.locator(".page-sub")).toContainText("已完成");
    await expect(page.locator(".card").filter({ hasText: "变更记录" })).toContainText("自动置为已完成");
  });
  test("父级进度按子项平均自动回算（部分完成也回算）", async ({ page }) => {
    await login(page);
    const parentId = await createWp(page, "进度回算-父");
    const a = await createWp(page, "进度回算-子A", parentId);
    const b = await createWp(page, "进度回算-子B", parentId);

    await page.goto(`/work-packages/${parentId}`);
    await expect(page.locator(".progress-number").first()).toContainText(/0\s*%/);

    // 子项 A 完成 → 父级 (100+0)/2 = 50%，状态自动进入进行中
    await markDone(page, a);
    await page.goto(`/work-packages/${parentId}`);
    await expect(page.locator(".progress-number").first()).toContainText(/50\s*%/);
    await expect(page.locator(".page-sub")).toContainText("进行中");
    // 父级进度不可手改（只有隐藏域）
    await expect(page.locator('input[name="progress"]')).toHaveCount(1);
    await expect(page.locator('input[name="progress"]')).toBeHidden();

    // 子项 B 做到 50% → 父级 (100+50)/2 = 75%
    await page.goto(`/work-packages/${b}`);
    await page.locator('input[name="status"][value="in_progress"]').check();
    await page.fill('input[name="progress"]', "50");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("工作包已保存", { timeout: 5_000 });

    await page.goto(`/work-packages/${parentId}`);
    await expect(page.locator(".progress-number").first()).toContainText(/75\s*%/);

    // 子项全部完成 → 父级 100% 且已完成
    await markDone(page, b);
    await page.goto(`/work-packages/${parentId}`);
    await expect(page.locator(".progress-number").first()).toContainText(/100\s*%/);
    await expect(page.locator(".page-sub")).toContainText("已完成");
  });
});
