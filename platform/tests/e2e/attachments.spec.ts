import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const file = (name: string, mimeType: string, body: string | Buffer) => ({
  name,
  mimeType,
  buffer: Buffer.isBuffer(body) ? body : Buffer.from(body, "utf-8"),
});

test.describe("附件上传", () => {
  test("上传后出现在附件列表并可下载", async ({ page }) => {
    await login(page);
    await page.goto("/docs");
    await page.getByRole("link", { name: "需求规格说明书 v1.2" }).click();
    await expect(page.locator(".page-title")).toContainText("需求规格说明书");

    await page.setInputFiles('input[name="file"]', file("联调记录.md", "text/markdown", "# 联调记录\n\n- 2026-11-12 完成接口冒烟\n"));
    await page.getByRole("button", { name: "上传", exact: true }).click();
    await expect(page.getByText(/已上传 联调记录/)).toBeVisible({ timeout: 8000 });

    await page.reload();
    const row = page.locator("tbody tr").filter({ hasText: "联调记录" });
    await expect(row).toBeVisible();

    const href = await row.locator("a").first().getAttribute("href");
    const res = await page.request.get(href!);
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain("接口冒烟");
  });

  test("超过大小限制被拒", async ({ page }) => {
    await login(page);
    await page.goto("/docs");
    await page.getByRole("link", { name: "总体架构与接口方案 v1.0" }).click();
    await page.setInputFiles('input[name="file"]', file("big.pdf", "application/pdf", Buffer.alloc(6 * 1024 * 1024, 1)));
    await page.getByRole("button", { name: "上传", exact: true }).click();
    await expect(page.locator(".state-error")).toContainText("5MB");
  });

  test("不支持的扩展名被拒", async ({ page }) => {
    await login(page);
    await page.goto("/docs");
    await page.getByRole("link", { name: "验收材料清单" }).click();
    await page.setInputFiles('input[name="file"]', file("bad.exe", "application/x-msdownload", "MZ"));
    await page.getByRole("button", { name: "上传", exact: true }).click();
    await expect(page.locator(".state-error")).toContainText("不支持的文件类型");
  });

  test("只读观察者上传被拒", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/docs");
    await page.getByRole("link", { name: "等保测评整改记录" }).click();
    await page.setInputFiles('input[name="file"]', file("viewer.md", "text/markdown", "observer upload"));
    await page.getByRole("button", { name: "上传", exact: true }).click();
    await expect(page.locator(".state-error")).toContainText("不能上传附件");
  });
});
