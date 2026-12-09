import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAIAQMAAAD+wSzIAAAABlBMVEX///+/v7+jQ3Y5AAAADklEQVQI12P4AIX8EAgALgAD/aNpbtEAAAAASUVORK5CYII=",
  "base64",
);

test.describe("附件预览", () => {
  test("图片点开弹层预览并可下载", async ({ page }) => {
    await login(page);
    await page.goto("/docs");
    await page.getByRole("link", { name: "验收材料清单" }).click();
    await page.setInputFiles('input[name="file"]', { name: "现场照片.png", mimeType: "image/png", buffer: png });
    await page.getByRole("button", { name: "上传", exact: true }).click();
    await page.waitForTimeout(1500);

    const link = page.getByRole("link", { name: "现场照片.png" });
    await expect(link).toBeVisible();
    await link.click();
    const dialog = page.locator(".preview-box");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("img")).toBeVisible();
    await expect(dialog.getByRole("link", { name: "下载" })).toHaveAttribute("download", "");
    await dialog.getByRole("button", { name: "关闭" }).click();
    await expect(dialog).toHaveCount(0);
  });
});

test.describe("打印", () => {
  test("周报提供导出 PDF，打印样式隐藏导航", async ({ page }) => {
    await login(page);
    await page.goto("/weekly");
    await expect(page.getByRole("button", { name: "导出 PDF" })).toBeVisible();
    await expect(page.getByRole("button", { name: /打印/ })).toHaveCount(0);
    // 打印介质下侧栏与顶栏应被隐藏
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".sidebar")).toBeHidden();
    await expect(page.locator(".topbar")).toBeHidden();
    await expect(page.locator(".page-title")).toBeVisible();
  });
});
