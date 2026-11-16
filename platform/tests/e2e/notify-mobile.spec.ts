import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("通知中心", () => {
  test("铃铛显示未读数，可全部已读", async ({ page }) => {
    await login(page);
    await page.goto("/dashboard");
    const bell = page.locator(".topbar-right button[title='通知']");
    await expect(bell.locator(".dot")).toBeVisible();
    const badgeText = (await bell.locator(".dot").innerText()).trim();
    expect(Number(badgeText) >= 1 || badgeText === "9+").toBeTruthy();

    await bell.click();
    const panel = page.locator(".notify-panel");
    await expect(panel).toBeVisible();
    await expect(panel.locator(".notify-item").first()).toBeVisible();

    await panel.getByRole("button", { name: "全部已读" }).click();
    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.locator(".topbar-right button[title='通知'] .dot")).toHaveCount(0);
  });

  test("点通知项跳转到对应对象", async ({ page }) => {
    await login(page);
    await page.goto("/dashboard");
    await page.locator(".topbar-right button[title='通知']").click();
    await page.locator(".notify-item").first().click();
    await expect(page).toHaveURL(/\/(work-packages|vulns|forum)/);
  });
});

test.describe("移动端", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("工作台无横向溢出", async ({ page }) => {
    await login(page);
    await page.goto("/dashboard");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("看板列横向滑动，首列可见", async ({ page }) => {
    await login(page);
    await page.goto("/board");
    const board = page.locator(".board-grid");
    await expect(board).toBeVisible();
    const scrollable = await board.evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(scrollable).toBeTruthy();
    await expect(page.locator(".board-col").first()).toBeVisible();
  });

  test("通知面板在窄屏铺满", async ({ page }) => {
    await login(page);
    await page.goto("/dashboard");
    await page.locator(".topbar-right button[title='通知']").click();
    const box = await page.locator(".notify-panel").boundingBox();
    expect(box!.width).toBeGreaterThan(300);
  });
});
