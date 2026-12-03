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

  test("可选择父工作包，保存后基础信息显示层级", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/3");
    const sel = page.locator('select[name="parentId"]');
    const option = await sel.locator("option").nth(1).getAttribute("value");
    const label = (await sel.locator("option").nth(1).innerText()).trim();
    await sel.selectOption(option!);
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.getByText("已保存")).toBeVisible();

    await page.reload();
    await expect(page.locator('select[name="parentId"]')).toHaveValue(option!);
    await expect(page.locator(".card").filter({ hasText: "基础信息" })).toContainText(label.split(" ")[0]);

    // 还原为顶层
    await page.locator('select[name="parentId"]').selectOption("0");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.getByText("已保存")).toBeVisible();
  });

  test("父级候选不包含自己与自己的子项", async ({ page }) => {
    await login(page);

    // 1) 自己不能作为自己的父级
    await page.goto("/work-packages/3");
    const opts = await page.locator('select[name="parentId"] option').evaluateAll((els) =>
      els.map((e) => (e as HTMLOptionElement).value),
    );
    expect(opts).not.toContain("3");

    // 2) 设置 wp3 的父级为某工作包 A
    const sel = page.locator('select[name="parentId"]');
    const parentId = await sel.locator("option").nth(1).getAttribute("value");
    await sel.selectOption(parentId!);
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.getByText("已保存")).toBeVisible();

    // 3) A 的父级候选里不应出现 wp3（会形成环）
    await page.goto(`/work-packages/${parentId}`);
    const parentOpts = await page.locator('select[name="parentId"] option').evaluateAll((els) =>
      els.map((e) => (e as HTMLOptionElement).value),
    );
    expect(parentOpts).not.toContain("3");

    // 清理：wp3 改回顶层
    await page.goto("/work-packages/3");
    await page.locator('select[name="parentId"]').selectOption("0");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.getByText("已保存")).toBeVisible();
  });
});
