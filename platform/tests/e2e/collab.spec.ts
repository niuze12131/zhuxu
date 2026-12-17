import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("讨论区", () => {
  test("列表展示帖子并可按分类筛选", async ({ page }) => {
    await login(page);
    await page.goto("/forum");
    await expect(page.locator(".page-title")).toContainText(/\d+ 帖/);
    await page.locator(".chip").filter({ hasText: "问题讨论" }).click();
    await expect(page).toHaveURL(/cat=qa/);
    expect(await page.locator(".forum-row").count()).toBeGreaterThanOrEqual(3);
  });

  test("发新帖进入独立页面，发布后进入帖子详情", async ({ page }) => {
    await login(page);
    await page.goto("/forum");
    await page.getByRole("link", { name: "发新帖" }).click();
    await expect(page).toHaveURL(/\/forum\/new/);
    await expect(page.locator(".page-title")).toContainText("发新帖");
    await page.fill('input[name="title"]', "测试帖子：联调环境申请流程");
    await page.fill('textarea[name="body"]', "请在这里补充联调环境申请的具体步骤与联系人。");
    await page.getByRole("button", { name: "发布帖子" }).click();
    await page.waitForURL(/\/forum\/\d+/);
    await expect(page.locator(".page-title")).toContainText("测试帖子");
  });

  test("超长无空格文本不会撑破页面", async ({ page }) => {
    await login(page);
    await page.goto("/forum/new");
    await page.fill('input[name="title"]', "超长文本溢出测试");
    await page.fill('textarea[name="body"]', "A".repeat(400) + "结束");
    await page.getByRole("button", { name: "发布帖子" }).click();
    await page.waitForURL(/\/forum\/\d+/);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(page.locator(".forum-body").first()).toBeVisible();
  });

  test("回复帖子后出现在列表", async ({ page }) => {
    await login(page);
    await page.goto("/forum");
    await page.getByRole("link", { name: /能耗看板 4K 下加载慢/ }).click();
    await page.fill('textarea[name="body"]', "可以试试把图表数据按需加载。");
    await page.getByRole("button", { name: "发布回复" }).click();
    await page.waitForTimeout(1000);
    await page.reload();
    await expect(page.getByText("可以试试把图表数据按需加载。")).toBeVisible();
  });

  test("只读观察者不能进入发帖页", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/forum/new");
    await expect(page).toHaveURL(/\/forum\?denied=post/);
  });
});

test.describe("会议", () => {
  test("列表展示全部项目会议并含参会人与会议结论列", async ({ page }) => {
    await login(page);
    await page.goto("/meetings");
    expect(await page.locator("tbody tr").count()).toBeGreaterThanOrEqual(3);
    await expect(page.locator("tbody")).toContainText("方案冻结评审");
    await expect(page.locator("body")).toContainText("全部项目");
    await expect(page.locator("thead")).toContainText("参会人");
    await expect(page.locator("thead")).toContainText("会议结论");
    await expect(page.locator("thead")).not.toContainText("议程");
  });

  test("会议详情展示参会人与会议结论，可保存会议结论", async ({ page }) => {
    await login(page);
    await page.goto("/meetings/1");
    await expect(page.locator(".page-sub")).toContainText("参会人");
    await page.fill('textarea[name="conclusion"]', "会议结论：11-15 前完成数据迁移方案评审");
    await page.getByRole("button", { name: "保存会议" }).click();
    await page.waitForTimeout(1000);
    await page.reload();
    await expect(page.locator('textarea[name="conclusion"]')).toHaveValue(/11-15 前完成数据迁移方案评审/);
  });
});
