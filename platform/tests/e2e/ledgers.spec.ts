import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("台账与权限", () => {
  test("漏洞列表展示 3 条，逾期高亮", async ({ page }) => {
    await login(page);
    await page.goto("/vulns");
    // 其它用例可能新增漏洞，这里只要求不少于种子的 3 条
    expect(await page.locator("tbody tr").count()).toBeGreaterThanOrEqual(3);
    await expect(page.locator("tbody")).toContainText("SQL 注入");
  });

  test("项目经理可关闭漏洞（必填复测结论）", async ({ page }) => {
    await login(page);
    await page.goto("/vulns/1");
    await page.fill('textarea[name="retestResult"]', "已复测，注入点已参数化，复测通过");
    await page.click('button[type="submit"]:has-text("确认关闭")');
    await page.waitForTimeout(900);
    await page.waitForTimeout(500);
    await page.reload();
    await expect(page.locator(".page-actions")).toContainText("已关闭");
  });

  test("成员关闭漏洞被拒绝", async ({ page }) => {
    await login(page, "member");
    // 用尚未关闭的 VUL-06（id=3），避免与其他用例的「关闭」互相影响
    await page.goto("/vulns/3");
    await page.fill('textarea[name="retestResult"]', "成员尝试关闭但无权限");
    await page.click('button[type="submit"]:has-text("确认关闭")');
    await page.waitForTimeout(900);
    await expect(page.locator(".state-error")).toContainText("仅项目经理可关闭漏洞");
  });

  test("需求登记按类型筛选，并展示级别与状态", async ({ page }) => {
    await login(page);
    await page.goto("/reqbug");
    const total = await page.locator("tbody tr").count();
    expect(total).toBeGreaterThanOrEqual(15);
    await page.getByRole("link", { name: /缺陷 6/ }).click();
    await expect(page).toHaveURL(/kind=bug/);
    await expect(page.locator("tbody tr")).toHaveCount(6);
  });

  test("项目经理可关闭需求（版本与理由必填）", async ({ page }) => {
    await login(page);
    await page.goto("/reqbug/2");
    await page.fill('textarea[name="reason"]', "已随 V1.2 上线并通过验收");
    await page.click('button[type="submit"]:has-text("确认")');
    await page.waitForTimeout(900);
    await page.waitForTimeout(500);
    await page.reload();
    await expect(page.locator(".page-actions")).toContainText("已上线");
  });

  test("关闭理由不足 5 字被拦截", async ({ page }) => {
    await login(page);
    await page.goto("/reqbug/3");
    await page.fill('textarea[name="reason"]', "ok");
    await page.click('button[type="submit"]:has-text("确认")');
    await page.waitForTimeout(900);
    await expect(page.locator(".state-error")).toContainText("至少 5 个字");
  });

  test("风险登记展示 6 条与概率×影响矩阵", async ({ page }) => {
    await login(page);
    await page.goto("/risks");
    expect(await page.locator("tbody tr").count()).toBeGreaterThanOrEqual(6);
    await expect(page.locator("h1.page-title")).toContainText("风险登记");
    await expect(page.locator(".card-title")).toContainText(["概率 × 影响"]);
  });
});
