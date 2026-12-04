import { expect, test } from "@playwright/test";
import { login } from "./helpers";

async function createWp(page: import("@playwright/test").Page, subject: string, parentId?: number) {
  await page.goto(parentId ? `/work-packages/new?parent=${parentId}` : "/work-packages/new");
  await page.waitForTimeout(300);
  await page.fill('input[name="subject"]', subject);
  await page.getByRole("button", { name: "创建", exact: true }).click();
  await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
  return Number(page.url().match(/work-packages\/(\d+)/)?.[1]);
}

async function markDone(page: import("@playwright/test").Page, id: number) {
  await page.goto(`/work-packages/${id}`);
  await page.waitForTimeout(300);
  await page.locator('select[name="status"]').selectOption("done");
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
});
