import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("P0 修复", () => {
  test("风险/问题工作包详情跳转风险台账，不再出现无效编辑表单", async ({ page }) => {
    await login(page);
    // WP-0131 是 I-01 的关联工作包，详情应跳到风险台账
    await page.goto("/work-packages/24");
    await expect(page).toHaveURL(/\/risks\/\d+/, { timeout: 10_000 });
    // 风险详情是风险表单（有应对措施），不是工作包属性表单
    await expect(page.locator('textarea[name="response"]')).toBeVisible();
    await expect(page.getByRole("button", { name: "保存风险" })).toBeVisible();
  });

  test("周报快照带正文，文档详情可查看", async ({ page }) => {
    await login(page);
    await page.goto("/weekly");
    await page.getByRole("button", { name: "生成周报快照" }).click();
    await expect(page).toHaveURL(/generated=1/, { timeout: 10_000 });

    await page.goto("/docs");
    const link = page.locator('a[href^="/docs/"]').filter({ hasText: "项目周报" }).first();
    await expect(link).toBeVisible();
    await link.click();
    await expect(page.locator(".doc-body")).toContainText("完成率");
    await expect(page.locator(".doc-body")).toContainText("本周完成");
  });

  test("项目可归档、恢复与彻底删除", async ({ page }) => {
    await login(page);
    // 新建一个用于归档的项目
    const name = "E2E 归档恢复项目";
    await page.goto("/portfolio/new");
    await page.fill('input[name="name"]', name);
    await page.fill('input[name="client"]', "某甲方");
    await page.getByRole("button", { name: "创建项目" }).click();
    await page.waitForURL(/\/portfolio\?created=\d+/, { timeout: 10_000 });

    // 归档
    await page.goto("/portfolio");
    const row = page.locator("tbody tr").filter({ hasText: name }).first();
    await row.getByRole("button", { name: new RegExp(`归档 ${name}`) }).click();
    await expect(page.locator(".flash-toast")).toContainText("已归档", { timeout: 5_000 });

    await page.reload();
    await expect(page.locator("tbody").first()).not.toContainText(name);
    const archived = page.locator(".card").filter({ hasText: "已归档项目" }).first();
    await expect(archived).toContainText(name);

    // 恢复
    await archived.locator("button").filter({ hasText: "恢复" }).click();
    await expect(page.locator(".flash-toast")).toContainText("已恢复", { timeout: 5_000 });
    await page.reload();
    await expect(page.locator("tbody").first()).toContainText(name);

    // 再归档后彻底删除
    const row2 = page.locator("tbody tr").filter({ hasText: name }).first();
    await row2.getByRole("button", { name: new RegExp(`归档 ${name}`) }).click();
    await expect(page.locator(".flash-toast")).toContainText("已归档", { timeout: 5_000 });
    await page.reload();
    const archived2 = page.locator(".card").filter({ hasText: "已归档项目" }).first();
    await archived2.getByRole("button", { name: "彻底删除" }).click();
    await archived2.getByRole("button", { name: "确认" }).click();
    await expect(page.locator(".flash-toast")).toContainText("已彻底删除", { timeout: 5_000 });
    await page.reload();
    await expect(page.locator("body")).not.toContainText(name);

    // 不可恢复的删除必须留审计（回归：purgeProject 曾漏写 auditLog）
    await page.goto("/admin?tab=audit");
    const audit = page.locator("table.data tbody");
    await expect(audit).toContainText("purge_project", { timeout: 10_000 });
    await expect(audit).toContainText(name);
  });

  test("点击项目名会切换当前项目并打开概览", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio");
    const target = "智慧停车一期";
    await page.locator("tbody tr").filter({ hasText: target }).first().getByRole("button", { name: target, exact: true }).click();
    await expect(page).toHaveURL(/\/overview/, { timeout: 10_000 });
    await expect(page.locator(".page-sub").first()).toContainText(target);
  });
});
