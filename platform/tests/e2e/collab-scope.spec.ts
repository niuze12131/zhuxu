import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("协作模块跨项目", () => {
  test("文档/讨论区/会议在切换项目后仍显示全部项目内容", async ({ page }) => {
    await login(page);
    await page.goto("/overview");
    const source = (await page.locator(".switch-name").innerText()).trim();

    // 在源项目下各建一条
    await page.goto("/docs/new");
    await page.fill('input[name="title"]', "E2E 跨项目文档");
    await page.getByRole("button", { name: "创建文档" }).click();
    await page.waitForURL(/\/docs\/\d+/, { timeout: 10_000 });

    await page.goto("/forum/new");
    await page.fill('input[name="title"]', "E2E 跨项目帖子");
    await page.fill('textarea[name="body"]', "用于验证切换项目后仍能看到的帖子内容。");
    await page.getByRole("button", { name: "发布帖子" }).click();
    await page.waitForURL(/\/forum\/\d+/, { timeout: 10_000 });

    await page.goto("/meetings/new");
    await page.fill('input[name="title"]', "E2E 跨项目会议");
    await page.getByRole("button", { name: "创建会议" }).click();
    await page.waitForURL(/\/meetings\/\d+/, { timeout: 10_000 });

    // 切到另一个项目
    await page.goto("/portfolio");
    await page.locator("tbody tr").filter({ hasText: "办公园区网络改造" }).first()
      .getByRole("button", { name: "办公园区网络改造", exact: true }).click();
    await expect(page).toHaveURL(/\/overview/, { timeout: 10_000 });
    await expect(page.locator(".switch-name")).toContainText("办公园区网络改造");

    // 三个列表仍是全部项目
    await page.goto("/docs");
    await expect(page.locator("body")).toContainText("E2E 跨项目文档");
    await expect(page.locator("body")).toContainText(source);

    await page.goto("/forum");
    await expect(page.locator("body")).toContainText("E2E 跨项目帖子");
    await expect(page.locator("body")).toContainText(source);

    await page.goto("/meetings");
    await expect(page.locator("body")).toContainText("E2E 跨项目会议");
    await expect(page.locator("body")).toContainText(source);
  });
});
