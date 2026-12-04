import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("工作包附件 / 工时 / 父级", () => {
  test("上传附件后出现在列表并可下载、删除", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/2");

    await page.setInputFiles('input[name="file"]', {
      name: "验收说明.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("hello zhuxu"),
    });
    await page.getByRole("button", { name: "上传", exact: true }).click();
    await expect(page.getByText("已上传 验收说明.txt")).toBeVisible();

    const card = page.locator(".card").filter({ hasText: "附件" }).first();
    await expect(card).toContainText("验收说明.txt");

    // 下载可访问
    const href = await card.locator('a[href^="/api/attachments/"]').first().getAttribute("href");
    const res = await page.request.get(`http://127.0.0.1:3200${href}`);
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain("hello zhuxu");

    // 删除
    await card.getByRole("button", { name: "删除" }).first().click();
    await page.waitForTimeout(1000);
    await page.reload();
    await expect(page.locator(".card").filter({ hasText: "附件" }).first()).not.toContainText("验收说明.txt");
  });

  test("登记工时后汇总显示，并可删除自己的记录", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/2");

    const panel = page.locator(".card").filter({ hasText: "工时记录" }).first();
    await panel.locator('input[name="hours"]').fill("2.5");
    await panel.locator('input[name="note"]').fill("需求梳理");
    await panel.getByRole("button", { name: "登记工时" }).click();
    await expect(panel).toContainText("需求梳理");
    await expect(panel).toContainText("实际 2.5h");

    await panel.getByRole("button", { name: "删除" }).first().click();
    await page.waitForTimeout(1000);
    await page.reload();
    await expect(page.locator(".card").filter({ hasText: "工时记录" }).first()).toContainText("还没有工时记录");
  });

  test("通过 ?parent 创建子包，详情页显示父级链接且不可再改", async ({ page }) => {
    await login(page);
    // 用一个新建的父包，避免受其它用例影响
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 父包（extras）");
    await page.getByRole("button", { name: "创建", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+/, { timeout: 10_000 });
    const parentId = Number(page.url().match(/work-packages\/(\d+)/)?.[1]);
    const parentCode = (await page.locator(".page-sub").innerText()).match(/WP-\d+/)?.[0] ?? "";

    await page.goto(`/work-packages/new?parent=${parentId}`);
    await page.fill('input[name="subject"]', "E2E 子包（extras）");
    await page.getByRole("button", { name: "创建", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+/, { timeout: 10_000 });

    // 子包详情显示父级链接，且没有父级下拉
    await expect(page.locator(".kv-row")).toContainText("父级");
    await expect(page.locator(`a[href="/work-packages/${parentId}"]`).first()).toBeVisible();
    await expect(page.locator('select[name="parentId"]')).toHaveCount(0);
    void parentCode;
  });
});
