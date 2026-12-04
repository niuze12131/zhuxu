import { expect, test } from "@playwright/test";
import { login } from "./helpers";

async function createWp(page: import("@playwright/test").Page, subject: string, parentId?: number) {
  await page.goto(parentId ? `/work-packages/new?parent=${parentId}` : "/work-packages/new");
  await page.waitForTimeout(400);
  await page.fill('input[name="subject"]', subject);
  await page.getByRole("button", { name: "创建", exact: true }).click();
  await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
  return Number(page.url().match(/work-packages\/(\d+)/)?.[1]);
}

async function markDone(page: import("@playwright/test").Page, id: number) {
  await page.goto(`/work-packages/${id}`);
  await page.waitForTimeout(400);
  await page.locator('select[name="status"]').selectOption("done");
  await page.fill('input[name="progress"]', "100");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.locator(".flash-toast")).toContainText("工作包已保存", { timeout: 5_000 });
}

test.describe("子工作包与自动完成", () => {
  test("详情页可创建子工作包，父级不可改", async ({ page }) => {
    await login(page);
    const parentId = await createWp(page, "E2E 父工作包（层级测试）");

    await page.goto(`/work-packages/${parentId}`);
    await expect(page.locator('select[name="parentId"]')).toHaveCount(0);
    await expect(page.getByRole("link", { name: "新建子工作包" })).toBeVisible();

    const childId = await createWp(page, "E2E 子工作包一", parentId);
    await page.goto(`/work-packages/${childId}`);
    await expect(page.locator('select[name="parentId"]')).toHaveCount(0);

    await page.goto(`/work-packages/${parentId}`);
    const hier = page.locator(".hier");
    await expect(hier).toContainText("E2E 子工作包一");
    await expect(page.locator(".embed-head")).toContainText("0/1 子项完成");
  });

  test("子工作包全部完成时父工作包自动完成；编辑子包不会丢父级", async ({ page }) => {
    await login(page);
    const parentId = await createWp(page, "E2E 父工作包（自动完成）");
    const a = await createWp(page, "E2E 子包 A", parentId);
    const b = await createWp(page, "E2E 子包 B", parentId);

    await markDone(page, a);
    // A 完成后父级还未完成（B 未完成）
    await page.goto(`/work-packages/${parentId}`);
    await expect(page.locator(".page-sub")).not.toContainText("已完成");

    await markDone(page, b);
    await page.goto(`/work-packages/${parentId}`);
    await expect(page.locator(".page-sub")).toContainText("已完成");
    await expect(page.locator(".hier")).toContainText("E2E 子包 A");
    await expect(page.locator(".embed-head")).toContainText("2/2 子项完成");
    await expect(page.locator(".card").filter({ hasText: "变更记录" })).toContainText("自动置为已完成");
  });
});
