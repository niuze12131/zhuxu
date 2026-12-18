import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const file = (name: string, mimeType: string, body: string) => ({ name, mimeType, buffer: Buffer.from(body, "utf-8") });

test.describe("附件版本链", () => {
  test("替换上传生成 v2 并保留旧版本", async ({ page }) => {
    await login(page);
    await page.goto("/docs");
    await page.getByRole("link", { name: "需求规格说明书 v1.2" }).click();

    await page.setInputFiles('input[name="file"]', file("设计说明.md", "text/markdown", "# v1\n初版内容"));
    await page.getByRole("button", { name: "上传", exact: true }).click();
    await page.waitForTimeout(1200);
    await page.reload();

    const row = page.locator("tbody tr").filter({ hasText: "设计说明.md" }).first();
    await expect(row).toContainText("v1");

    await page.setInputFiles('input[name="file"]', file("设计说明.md", "text/markdown", "# v2\n修订内容"));
    await page.locator('select[name="supersedes"]').selectOption({ index: 1 });
    await page.getByRole("button", { name: "上传", exact: true }).click();
    await page.waitForTimeout(1200);
    await page.reload();

    const table = page.locator("tbody");
    await expect(table).toContainText("v2");
    await expect(table).toContainText("v1");
    await expect(table).toContainText("已被新版本替换");
  });
});

test.describe("详情浮层", () => {
  test("列表内点开浮层，地址带 peek，可关闭回到筛选", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages?status=blocked");
    await page.getByRole("link", { name: "硬件到货与部署" }).click();
    await expect(page).toHaveURL(/peek=\d+/);
    await expect(page.locator(".peek-drawer")).toContainText("进展备注");
    await expect(page.locator(".peek-drawer")).not.toContainText("描述");
    const drawer = page.locator(".drawer.is-open");
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText("硬件到货与部署");

    await drawer.getByRole("link", { name: "关闭" }).click();
    await expect(page).not.toHaveURL(/peek=/);
    await expect(page).toHaveURL(/status=blocked/);
  });

  test("浮层里有打开完整页面的入口", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages?peek=13");
    const drawer = page.locator(".drawer.is-open");
    await expect(drawer).toBeVisible();
    await drawer.getByRole("link", { name: "打开完整页面" }).click();
    await expect(page).toHaveURL(/\/work-packages\/\d+$/);
  });

  test("浮层进展备注展示全部（不再只显示最近 2 条）", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 浮层备注全部");
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+/, { timeout: 10_000 });
    const id = Number(page.url().match(/work-packages\/(\d+)/)?.[1]);

    const notes = ["浮层备注一", "浮层备注二", "浮层备注三"];
    for (const t of notes) {
      await page.locator('textarea[name="body"]').first().fill(t);
      await page.getByRole("button", { name: "添加备注" }).click();
      await expect(page.locator(".note-item").filter({ hasText: t })).toBeVisible({ timeout: 8_000 });
    }

    await page.goto(`/work-packages?peek=${id}`);
    const drawer = page.locator(".peek-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText("共 3 条");
    await expect(drawer.locator(".peek-note")).toHaveCount(3);
    for (const t of notes) await expect(drawer).toContainText(t);
  });
});

test.describe("长列表", () => {
  test("每页 100 条并保留筛选参数", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    await page.locator('select:has(option[value="500"])').first().selectOption("100");
    await expect(page).toHaveURL(/size=100/);
    await expect(page.locator(".page-sub")).toContainText("每页 100");
  });
});
