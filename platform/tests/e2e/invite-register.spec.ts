import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("自助注册", () => {
  test("登录页有注册入口，注册后为待开通状态", async ({ page }) => {
    const email = `reg${Date.now() % 1000000}@zhuxu.cn`;

    await page.goto("/login");
    await page.getByRole("link", { name: "注册" }).click();
    await expect(page).toHaveURL(/\/register/);
    await expect(page.locator(".auth2-head h1")).toHaveText("注册");

    await page.fill('input[name="name"]', "注册测试同事");
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', "Zhuxu@2026");
    await page.fill('input[name="confirm"]', "Zhuxu@2026");
    await page.getByRole("button", { name: "提交注册申请" }).click();

    await expect(page).toHaveURL(/\/login\?pending=1/);
    await expect(page.locator(".auth2-notice")).toContainText("等待管理员开通");

    // 待开通账号不能登录，且提示明确
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', "Zhuxu@2026");
    await page.getByRole("button", { name: "登录", exact: true }).click();
    await expect(page.locator(".auth2-error")).toContainText("待开通或已停用");
  });

  test("两次密码不一致会被拦截", async ({ page }) => {
    await page.goto("/register");
    await page.fill('input[name="name"]', "不一致测试");
    await page.fill('input[name="email"]', `mismatch${Date.now() % 100000}@zhuxu.cn`);
    await page.fill('input[name="password"]', "Zhuxu@2026");
    await page.fill('input[name="confirm"]', "Zhuxu@2027");
    await page.getByRole("button", { name: "提交注册申请" }).click();
    await expect(page.locator(".auth2-error")).toContainText("两次输入的密码不一致");
  });
});

test.describe("邀请开通", () => {
  test("生成邀请链接 → 设置密码 → 自动加入项目并可登录", async ({ page, browser }) => {
    const email = `invite${Date.now() % 1000000}@zhuxu.cn`;

    await login(page);
    await page.goto("/members");
    const inviteCard = page.locator(".card").filter({ hasText: "邀请新成员" });
    await inviteCard.getByRole("button", { name: "展开" }).click();
    await inviteCard.locator('input[name="email"]').fill(email);
    await inviteCard.locator('select[name="role"]').selectOption("viewer");
    await inviteCard.getByRole("button", { name: "生成邀请链接" }).click();

    const banner = page.locator(".card").filter({ hasText: "邀请链接已生成" });
    await expect(banner).toBeVisible();
    const link = await banner.locator("input.mono").inputValue();
    expect(link).toContain("/invite/");

    // 用无痕上下文打开邀请链接（模拟未登录的新人）
    const ctx = await browser.newContext();
    const guest = await ctx.newPage();
    await guest.goto(link);
    await expect(guest.locator(".auth2-head h1")).toHaveText("接受邀请");
    await guest.fill('input[name="name"]', "受邀同事");
    await guest.fill('input[name="password"]', "Zhuxu@2026");
    await guest.fill('input[name="confirm"]', "Zhuxu@2026");
    await guest.getByRole("button", { name: "设置密码并加入" }).click();
    await expect(guest).toHaveURL(/\/login\?invited=1/, { timeout: 10_000 });
    await expect(guest.locator(".auth2-notice")).toContainText("邀请已接受");

    // 用新账号登录，进入工作台
    await guest.fill('input[name="email"]', email);
    await guest.fill('input[name="password"]', "Zhuxu@2026");
    await guest.getByRole("button", { name: "登录", exact: true }).click();
    await expect(guest).toHaveURL(/\/dashboard/, { timeout: 10_000 });
    await ctx.close();

    // 成员列表里能看到（按唯一邮箱定位），角色为观察者
    await page.reload();
    const row = page.locator("tbody tr").filter({ hasText: email });
    await expect(row).toBeVisible();
    await expect(row.locator('select[name="role"]')).toHaveValue("viewer");
  });

  test("无效邀请链接给出不可用提示", async ({ page }) => {
    await page.goto("/invite/not-a-real-token");
    await expect(page.locator(".auth2-head h1")).toHaveText("邀请不可用");
    await expect(page.locator(".auth2-head p")).toContainText("已过期、已被使用或已被撤销");
  });
});

test.describe("自助注册开关", () => {
  test("关闭后注册页不可用，登录页仍保留入口但提示关闭", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=org");
    await page.selectOption('select[name="allowSelfRegister"]', "0");
    await page.getByRole("button", { name: "保存组织信息" }).click();
    await expect(page.getByText("组织信息已保存")).toBeVisible();

    const guest = await page.context().browser()!.newContext();
    const anon = await guest.newPage();
    await anon.goto("http://127.0.0.1:3200/register");
    await expect(anon.locator(".auth2-head h1")).toHaveText("注册");
    await expect(anon.locator(".auth2-head p")).toContainText("未开放自助注册");
    await expect(anon.locator('input[name="name"]')).toHaveCount(0);
    await guest.close();

    // 复原
    await page.reload();
    await page.selectOption('select[name="allowSelfRegister"]', "1");
    await page.getByRole("button", { name: "保存组织信息" }).click();
    await expect(page.getByText("组织信息已保存")).toBeVisible();
  });
});
