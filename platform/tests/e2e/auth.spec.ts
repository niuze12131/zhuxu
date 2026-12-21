import { expect, test } from "@playwright/test";
import { login, PASSWORD, USERS } from "./helpers";

test.describe("认证与会话", () => {
  test("未登录访问受保护页面会跳登录并带 next", async ({ page }) => {
    await page.goto("/work-packages");
    await expect(page).toHaveURL(/\/login\?next=%2Fwork-packages/);
  });

  test("错误密码给出提示且不跳转", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[name="email"]', USERS.pm.email);
    await page.fill('input[name="password"]', "wrong-password");
    await page.click('button[type="submit"]');
    await expect(page.locator(".auth2-error")).toContainText("邮箱或密码不正确");
    await expect(page).toHaveURL(/\/login/);
  });

  test("正确密码进入工作台并显示当前用户", async ({ page }) => {
    await login(page);
    await expect(page.locator("h1.page-title")).toContainText("工作台");
    await expect(page.locator(".sidebar-foot .who b")).toHaveText(USERS.pm.name);
  });

  test("退出后回到登录页且不再能访问受保护页", async ({ page }) => {
    await login(page);
    await page.getByRole("button", { name: "退出" }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("登录后跳转", () => {
  test("根路径未登录被引导到登录页", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test("带 next=/ 登录后进入工作台而不是 404", async ({ page }) => {
    await page.goto("/login?next=%2F");
    await page.fill('input[name="email"]', "zhou.wei@zhuxu.cn");
    await page.fill('input[name="password"]', "zhuxu@2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator("h1").first()).toContainText("工作台");
  });

  test("站外 next 被拦截，回落到工作台", async ({ page }) => {
    await page.goto("/login?next=%2F%2Fevil.example.com");
    await page.fill('input[name="email"]', "zhou.wei@zhuxu.cn");
    await page.fill('input[name="password"]', "zhuxu@2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);
  });
});

test.describe("登录页布局", () => {
  test("品牌分栏 + 表单可见，窄屏无横向溢出", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator(".auth3-sheet")).toBeVisible();
    await expect(page.locator(".auth3-brand")).toContainText("把项目");
    await expect(page.locator(".auth3-panel .auth2-head h1")).toHaveText("登录");
    await expect(page.locator(".auth3-panel .auth2-form-body")).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await expect(page.locator(".auth3-sheet")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
