import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("讨论区", () => {
  test("列表展示 8 帖并可按分类筛选", async ({ page }) => {
    await login(page);
    await page.goto("/forum");
    await expect(page.locator(".page-title")).toContainText("8 帖");
    await page.getByRole("link", { name: /问题讨论/ }).click();
    await expect(page).toHaveURL(/cat=qa/);
    await expect(page.locator(".rem-row")).toHaveCount(3);
  });

  test("发新帖后进入帖子详情", async ({ page }) => {
    await login(page);
    await page.goto("/forum");
    await page.getByRole("button", { name: "发新帖" }).click();
    await page.fill('input[name="title"]', "测试帖子：联调环境申请流程");
    await page.fill('textarea[name="body"]', "请在这里补充联调环境申请的具体步骤与联系人。");
    await page.getByRole("button", { name: "发布" }).click();
    await page.waitForURL(/\/forum\/\d+/);
    await expect(page.locator(".page-title")).toContainText("测试帖子");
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

  test("只读观察者不能发帖", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/forum");
    await page.getByRole("button", { name: "发新帖" }).click();
    await page.fill('input[name="title"]', "观察者尝试发帖");
    await page.fill('textarea[name="body"]', "观察者不应该能发帖，这条应该被拒绝。");
    await page.getByRole("button", { name: "发布" }).click();
    await expect(page.locator(".pop .tiny")).toContainText("只读观察者不能发帖");
  });
});

test.describe("会议", () => {
  test("列表展示 3 场并含议程/决议数", async ({ page }) => {
    await login(page);
    await page.goto("/meetings");
    await expect(page.locator("tbody tr")).toHaveCount(3);
    await expect(page.locator("tbody")).toContainText("方案冻结评审");
  });

  test("会议详情展示议程与决议，可新增决议", async ({ page }) => {
    await login(page);
    await page.goto("/meetings/1");
    await expect(page.locator(".card-title").filter({ hasText: "议程" })).toBeVisible();
    await page.fill('textarea[name="text"]', "决定 11-15 前完成数据迁移方案评审");
    await page.getByRole("button", { name: "添加决议" }).click();
    await page.waitForTimeout(1000);
    await page.reload();
    await expect(page.locator("tbody")).toContainText("11-15 前完成数据迁移方案评审");
  });
});
