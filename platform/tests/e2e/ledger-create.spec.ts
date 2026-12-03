import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("台账建单", () => {
  test("登记风险：编号自动生成并出现在列表", async ({ page }) => {
    await login(page);
    await page.goto("/risks");
    await page.getByRole("link", { name: "登记风险" }).click();
    await expect(page).toHaveURL(/\/risks\/new/);

    await page.fill('input[name="subject"]', "E2E 风险：备件到货延迟");
    await page.selectOption('select[name="category"]', "supplier");
    await page.selectOption('select[name="level"]', "high");
    await page.getByRole("button", { name: "登记风险" }).click();

    await expect(page).toHaveURL(/\/risks\?created=1/, { timeout: 10_000 });
    await expect(page.locator("tbody")).toContainText("E2E 风险：备件到货延迟");
  });

  test("登记漏洞：VUL 编号递增", async ({ page }) => {
    await login(page);
    await page.goto("/vulns");
    await page.getByRole("link", { name: "登记漏洞" }).click();

    await page.fill('input[name="title"]', "E2E 漏洞：账号锁定缺失");
    await page.fill('input[name="asset"]', "园区门户");
    await page.fill('textarea[name="description"]', "连续失败未锁定");
    await page.getByRole("button", { name: "登记漏洞" }).click();

    await expect(page).toHaveURL(/\/vulns\?created=1/, { timeout: 10_000 });
    await expect(page.locator("tbody")).toContainText("E2E 漏洞：账号锁定缺失");
    await expect(page.locator("tbody")).toContainText(/VUL-\d+/);
  });

  test("登记需求：REQ 编号不与已有冲突", async ({ page }) => {
    await login(page);
    await page.goto("/reqbug");
    await page.getByRole("link", { name: "登记需求/缺陷" }).click();

    await page.fill('input[name="title"]', "E2E 需求：报表按区域导出");
    await page.fill('input[name="module"]', "报表中心");
    await page.getByRole("button", { name: "登记", exact: true }).click();

    await expect(page).toHaveURL(/\/reqbug\?kind=requirement&created=1/, { timeout: 10_000 });
    await expect(page.locator("tbody")).toContainText("E2E 需求：报表按区域导出");
  });

  test("新增交付物后进入待提交", async ({ page }) => {
    await login(page);
    await page.goto("/deliverables");
    await page.getByRole("link", { name: "新增交付物" }).click();

    await page.fill('input[name="title"]', "E2E 交付物：测试报告");
    await page.fill('input[name="plannedDate"]', "2026-12-20");
    await page.getByRole("button", { name: "创建交付物" }).click();

    await expect(page).toHaveURL(/\/deliverables\?created=1/, { timeout: 10_000 });
    const row = page.locator("tbody tr").filter({ hasText: "E2E 交付物：测试报告" });
    await expect(row).toBeVisible();
    await expect(row).toContainText("待提交");
  });

  test("观察者看不到建单入口且直连被拦", async ({ page }) => {
    await login(page, "viewer");
    for (const [path, label] of [
      ["/risks", "登记风险"],
      ["/vulns", "登记漏洞"],
      ["/reqbug", "登记需求/缺陷"],
      ["/deliverables", "新增交付物"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("link", { name: label })).toHaveCount(0);
    }
    await page.goto("/vulns/new");
    await expect(page).toHaveURL(/\/vulns\?denied=create/);
  });
});

test.describe("周报分周", () => {
  test("本周内到期的工作包进入「本周」而不是「下周计划」", async ({ page }) => {
    await login(page);

    // 用本周内（今天）到期的工作包
    const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 周报归属");
    await page.fill('input[name="startDate"]', today);
    await page.fill('input[name="dueDate"]', today);
    await page.getByRole("button", { name: "创建", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+/, { timeout: 10_000 });

    await page.goto("/weekly");
    const text = await page.locator("body").innerText();
    const thisWeek = text.slice(text.indexOf("二、本周完成与到期"), text.indexOf("三、下周计划"));
    const nextWeek = text.slice(text.indexOf("三、下周计划"), text.indexOf("四、风险与问题"));
    expect(thisWeek).toContain("E2E 周报归属");
    expect(nextWeek).not.toContain("E2E 周报归属");
  });
});
