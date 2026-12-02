import { expect, test } from "@playwright/test";

test.describe("登录页", () => {
  test("是平台登录入口，不绑定具体项目", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator(".auth2-box")).toBeVisible();
    await expect(page.locator(".auth2-head h1")).toHaveText("登录");
    await expect(page.locator(".auth2-head p")).toContainText("项目管理平台");
    // 不应出现单个项目的名字或数据卡
    await expect(page.locator("body")).not.toContainText("滨江智慧园区");
    await expect(page.locator(".auth2")).not.toContainText("在建项目");
  });

  test("字段与操作用 OpenProject 式排布", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator('input[name="remember"]')).toBeChecked();
    await expect(page.getByRole("button", { name: "登录", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "忘记密码？" })).toHaveAttribute("href", "/forgot");
  });

  test("忘记密码进入重置申请页", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "忘记密码？" }).click();
    await expect(page).toHaveURL(/\/forgot/);
    await expect(page.locator(".auth2-head h1")).toHaveText("重置密码");
  });

  test("显示/隐藏密码切换", async ({ page }) => {
    await page.goto("/login");
    const pwd = page.locator('input[name="password"]');
    await expect(pwd).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "显示密码" }).click();
    await expect(pwd).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "隐藏密码" }).click();
    await expect(pwd).toHaveAttribute("type", "password");
  });

  test("一键填入演示账号并登录成功", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[name="email"]', "");
    await page.getByRole("button", { name: /填入 zhou.wei/ }).click();
    await expect(page.locator('input[name="email"]')).toHaveValue("zhou.wei@zhuxu.cn");
    await page.getByRole("button", { name: "登录", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("密码错误时表单内提示", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[name="email"]', "zhou.wei@zhuxu.cn");
    await page.fill('input[name="password"]', "wrong-password");
    await page.getByRole("button", { name: "登录", exact: true }).click();
    await expect(page.locator(".auth2-error")).toContainText("邮箱或密码不正确");
  });
});

test.describe("登录页移动端", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("窄屏单列、无横向溢出", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator(".auth2-box")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
