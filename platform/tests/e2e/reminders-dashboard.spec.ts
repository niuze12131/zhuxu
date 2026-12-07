import { expect, test } from "@playwright/test";
import { login } from "./helpers";

function cnDate(offsetDays: number) {
  const d = new Date(Date.now() + 8 * 3600_000 + offsetDays * 86400_000);
  return d.toISOString().slice(0, 10);
}

test.describe("工作台与到期提醒一致", () => {
  test("7 天内到期的工作包同时出现在工作台和提醒页，并带项目名", async ({ page }) => {
    await login(page);
    // 专用项目
    await page.goto("/portfolio/new");
    await page.fill('input[name="name"]', "E2E 提醒项目");
    await page.fill('input[name="client"]', "某甲方");
    await page.getByRole("button", { name: "创建项目" }).click();
    await page.waitForURL(/\/portfolio\?created=\d+/, { timeout: 10_000 });

    // 4 天后到期的工作包
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 提醒任务");
    await page.fill('input[name="startDate"]', cnDate(0));
    await page.fill('input[name="dueDate"]', cnDate(4));
    await page.getByRole("button", { name: "创建", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+/, { timeout: 10_000 });

    // 再建一个空项目，把「当前项目」切走：提醒仍应显示上一个项目的条目
    await page.goto("/portfolio/new");
    await page.fill('input[name="name"]', "E2E 提醒项目二");
    await page.fill('input[name="client"]', "另一甲方");
    await page.getByRole("button", { name: "创建项目" }).click();
    await page.waitForURL(/\/portfolio\?created=\d+/, { timeout: 10_000 });

    // 工作台：只显示数量，不再铺明细
    await page.goto("/dashboard");
    const kpi = page.locator(".kpi").filter({ hasText: "7 天内到期" });
    await expect(kpi).toBeVisible();
    await expect(kpi.locator(".kpi-value b")).not.toHaveText("0");
    await expect(page.locator(".card").filter({ hasText: "即将到期" })).toHaveCount(0);

    // 到期提醒
    await page.goto("/reminders");
    await expect(page.locator(".page-title")).toContainText("到期提醒");
    await expect(page.locator(".rem-bucket").filter({ hasText: "7 天内" })).toHaveCount(1);
    const row = page.locator(".rem-row").filter({ hasText: "E2E 提醒任务" });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("E2E 提醒项目");
  });
});
