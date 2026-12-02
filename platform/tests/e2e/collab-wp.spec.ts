import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("工作包协作", () => {
  test("发表评论并出现在列表", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/5");
    await page.fill('textarea[name="body"]', "接口清单已更新，请复核鉴权字段。");
    await page.getByRole("button", { name: "发表评论" }).click();
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(page.getByText("接口清单已更新，请复核鉴权字段。")).toBeVisible();
  });

  test("只读观察者看不到评论框", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/work-packages/5");
    await expect(page.getByText("只读观察者不能评论。")).toBeVisible();
  });

  test("关注与取消关注", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/6");
    await page.getByRole("button", { name: "关注", exact: true }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.getByRole("button", { name: "已关注" })).toBeVisible();
    await page.getByRole("button", { name: "已关注" }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.getByRole("button", { name: "关注", exact: true })).toBeVisible();
  });

  test("添加并移除依赖关系", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/7");
    const panel = page.locator(".card").filter({ hasText: "依赖关系" });
    await panel.locator('select[name="toId"]').selectOption({ index: 1 });
    await panel.getByRole("button", { name: "添加" }).click();
    await page.waitForTimeout(1000);
    await page.reload();
    const again = page.locator(".card").filter({ hasText: "依赖关系" });
    await expect(again).toContainText(/前置 1|后置 1/);
    await again.getByRole("button", { name: "移除" }).first().click();
    await page.waitForTimeout(1000);
  });

  test("删除工作包后可在列表撤销", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/8");
    await page.getByRole("button", { name: "删除", exact: true }).click();
    await page.getByRole("button", { name: "确认删除" }).click();
    await expect(page).toHaveURL(/deleted=/);
    await expect(page.getByText("工作包已删除。")).toBeVisible();
    await page.getByRole("button", { name: "撤销" }).click();
    await page.waitForTimeout(1000);
    await page.goto("/work-packages/8");
    await expect(page.locator(".page-title")).toBeVisible();
  });

  test("草稿自动保存并在刷新后恢复", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/9");
    await page.fill('input[name="progress"]', "55");
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator('input[name="progress"]')).toHaveValue("55");
    await expect(page.getByText(/已恢复草稿/)).toBeVisible();
    await page.getByRole("button", { name: "放弃草稿" }).click();
  });
});

test.describe("命令面板操作组", () => {
  test("搜索「导入」命中操作", async ({ page }) => {
    await login(page);
    await page.waitForTimeout(500);
    await page.keyboard.press("Control+k");
    await page.locator(".pal-input input").fill("导入");
    await expect(page.locator(".pal-group").filter({ hasText: "操作" })).toBeVisible();
    await expect(page.locator(".pal-item").filter({ hasText: "导入工作包" })).toBeVisible();
  });
});

test.describe("彻底删除二次确认", () => {
  test("必须先确认才能执行", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=trash");
    const bin = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "回收站" }) });
    const first = bin.getByRole("button", { name: "彻底删除" }).first();
    if (!(await first.count())) test.skip(true, "回收站为空");
    await first.click();
    await expect(bin.getByText("不可恢复，确认？")).toBeVisible();
    await bin.getByRole("button", { name: "取消" }).click();
    await expect(bin.getByText("不可恢复，确认？")).toHaveCount(0);
  });
});
