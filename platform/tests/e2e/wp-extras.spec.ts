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

  test("已有工作包可通过详情页改父级（并防止挂到自己或后代下）", async ({ page }) => {
    await login(page);

    const createWp = async (subject: string, parentId?: number) => {
      await page.goto(parentId ? `/work-packages/new?parent=${parentId}` : "/work-packages/new");
      await page.fill('input[name="subject"]', subject);
      await page.getByRole("button", { name: "创建工作包", exact: true }).click();
      await page.waitForURL(/\/work-packages\/\d+/, { timeout: 10_000 });
      return Number(page.url().match(/work-packages\/(\d+)/)?.[1]);
    };

    const parentA = await createWp("E2E 改父级-A");
    const parentB = await createWp("E2E 改父级-B");
    const child = await createWp("E2E 改父级-子", parentA);

    // 详情页显示父级链接
    await expect(page.locator(`a[href="/work-packages/${parentA}"]`).first()).toBeVisible();

    // 下拉存在；候选不含自己（也不含后代），并包含「无（顶层）」
    const select = page.locator('select[name="parentId"]');
    await expect(select).toHaveCount(1);
    const values = await select.locator("option").evaluateAll((els) => els.map((e) => (e as HTMLOptionElement).value));
    expect(values).toContain("0");
    expect(values).not.toContain(String(child));

    // 改到 B 并保存
    await select.selectOption(String(parentB));
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("已保存", { timeout: 8_000 });
    // 关键：不刷新页面，控件仍要保持所选父级（曾经保存后被表单 reset 回「无」）
    await expect(page.locator('select[name="parentId"]')).toHaveValue(String(parentB));
    await page.reload();
    await expect(page.locator(`a[href="/work-packages/${parentB}"]`).first()).toBeVisible();
    await expect(page.locator('select[name="parentId"]')).toHaveValue(String(parentB));

    // 类型也可以改：任务 → 里程碑
    await page.locator('input[name="typeCode"][value="milestone"]').check();
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("已保存", { timeout: 8_000 });
    // 类型同理：不刷新也应保持里程碑
    await expect(page.locator('input[name="typeCode"][value="milestone"]')).toBeChecked();
    await page.reload();
    await expect(page.locator(".page-sub").first()).toContainText("里程碑");
    await expect(page.locator('input[name="typeCode"][value="milestone"]')).toBeChecked();

    // 移回顶层
    await page.locator('select[name="parentId"]').selectOption("0");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("已保存", { timeout: 8_000 });
    await page.reload();
    await expect(page.locator('select[name="parentId"]')).toHaveValue("0");
  });
});

test.describe("备注内嵌图片", () => {
  test("可粘贴/选择图片插入备注，并在备注与浮层中展示", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/5");
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
      "base64",
    );
    await page.setInputFiles("input[data-note-image]", { name: "note.png", mimeType: "image/png", buffer: png });
    const ta = page.locator('textarea[name="body"]').first();
    await expect(ta).toHaveValue(/!\[note\.png\]\(\/api\/attachments\/\d+\?inline=1\)/, { timeout: 8_000 });
    await page.getByRole("button", { name: "添加备注" }).click();
    await expect(page.locator(".note-img").first()).toBeVisible({ timeout: 8_000 });
    const ok = await page.locator(".note-img").first().evaluate((el) => (el as HTMLImageElement).naturalWidth > 0);
    expect(ok).toBeTruthy();

    // 列表浮层同样展示图片
    await page.goto("/work-packages?peek=5");
    await expect(page.locator(".peek-note .note-img").first()).toBeVisible({ timeout: 8_000 });
  });
});

test.describe("备注顺序", () => {
  test("新增备注追加在最下面", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/5");
    const ta = page.locator('textarea[name="body"]').first();
    await ta.fill("E2E 顺序-第一条");
    await page.getByRole("button", { name: "添加备注" }).click();
    await expect(page.locator(".note-item").filter({ hasText: "E2E 顺序-第一条" })).toBeVisible({ timeout: 8_000 });
    await ta.fill("E2E 顺序-第二条");
    await page.getByRole("button", { name: "添加备注" }).click();
    await expect(page.locator(".note-item").filter({ hasText: "E2E 顺序-第二条" })).toBeVisible({ timeout: 8_000 });

    const texts = await page.locator(".note-item").allInnerTexts();
    const first = texts.findIndex((t) => t.includes("E2E 顺序-第一条"));
    const second = texts.findIndex((t) => t.includes("E2E 顺序-第二条"));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(second).toBeGreaterThan(first);
  });
});

test.describe("备注限制", () => {
  test("备注最多 1000 字，超过会被拒绝", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/5");
    const ta = page.locator('textarea[name="body"]').first();
    await ta.fill("字".repeat(1001));
    await page.getByRole("button", { name: "添加备注" }).click();
    await expect(page.locator(".state-error")).toContainText("备注最多 1000 字", { timeout: 8_000 });

    await ta.fill("字".repeat(1000));
    await page.getByRole("button", { name: "添加备注" }).click();
    await expect(page.locator(".note-item").filter({ hasText: "字".repeat(1000) })).toBeVisible({ timeout: 8_000 });
  });

  test("备注图片上限 10MB（6MB 图片可上传）", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/5");
    const ta = page.locator('textarea[name="body"]').first();
    const big = Buffer.alloc(6 * 1024 * 1024, 7);
    await page.setInputFiles("input[data-note-image]", { name: "big.png", mimeType: "image/png", buffer: big });
    await expect(ta).toHaveValue(/\/api\/attachments\/\d+\?inline=1/, { timeout: 30_000 });
    await expect(page.getByText(/单张 ≤ 10MB/)).toBeVisible();
  });
});
