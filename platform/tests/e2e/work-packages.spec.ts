import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("工作包", () => {
  test("列表展示分页信息与行数一致", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    await expect(page.locator(".page-title")).toContainText(/共 \d+ 条/);
    await expect(page.locator(".wp-summary")).toBeVisible();
    const rows = await page.locator("tbody tr").count();
    expect(rows).toBeGreaterThanOrEqual(19);
    await expect(page.locator(".table-foot")).toContainText(/第 1 \/ \d+ 页/);
  });

  test("按状态筛选只返回该状态的工作包", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    await page.locator(".toolbar select").first().selectOption("blocked");
    await expect(page).toHaveURL(/status=blocked/);
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody tr").first()).toContainText("硬件到货与部署");
  });

  test("搜索无结果时展示空状态", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages?q=不存在的关键词xyz");
    await expect(page.locator(".empty-state")).toContainText("没有匹配的工作包");
  });

  test("详情页可用乐观锁保存完成度", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/2");
    await page.locator('input[name="status"][value="in_progress"]').check();
    await page.fill('input[name="progress"]', "55");
    await page.click('button[type="submit"]:has-text("保存")');
    await expect(page.getByText("已保存")).toBeVisible();
    await page.reload();
    await expect(page.locator('input[name="progress"]')).toHaveValue("55");
  });

  test("并发编辑后保存会提示冲突，并可覆盖保存", async ({ page, browser }) => {
    await login(page);
    // A 页打开详情，拿到旧版本号
    await page.goto("/work-packages/3");
    await expect(page.locator('input[name="progress"]')).toBeVisible();
    await page.waitForTimeout(700);

    // 另一浏览器上下文（独立会话缓存）先保存，推高 updatedAt
    const ctxB = await browser.newContext();
    const b = await ctxB.newPage();
    await login(b);
    await b.goto("/work-packages/3");
    await expect(b.locator('input[name="progress"]')).toBeVisible();
    await b.waitForTimeout(700);
    // 先设为进行中：避免命中「已完成必须 100%」的校验
    await b.locator('input[name="status"][value="in_progress"]').check();
    await b.fill('input[name="progress"]', "72");
    await b.click('button[type="submit"]:has-text("保存")');
    await b.waitForTimeout(1200);
    // 用全新页面确认已落库（草稿会误导，不能只看 reload）
    const verify = await ctxB.newPage();
    await verify.goto("/work-packages/3");
    await expect(verify.locator('input[name="progress"]')).toHaveValue("72");
    await ctxB.close();

    // A 页用旧版本号提交 → 冲突
    await page.bringToFront();
    await page.locator('input[name="status"][value="in_progress"]').check();
    await page.fill('input[name="progress"]', "66");
    await page.click('button[type="submit"]:has-text("保存")');
    await expect(page.locator(".state-error")).toContainText("已被他人修改");

    // 覆盖保存后以 DB 为准
    await page.click('button[name="force"]');
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(page.locator('input[name="progress"]')).toHaveValue("66");
  });

  test("非工作包编号不会出现在列表（风险记录被过滤）", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    await expect(page.locator("tbody")).not.toContainText("R-01");
  });
});
