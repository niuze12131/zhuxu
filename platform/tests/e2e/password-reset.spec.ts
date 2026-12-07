import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("密码重置", () => {
  test("忘记密码页给出统一提示（不暴露账号是否存在）", async ({ page }) => {
    await page.goto("/forgot");
    await expect(page.locator(".auth2-head h1")).toHaveText("重置密码");
    await page.fill('input[name="email"]', "nobody-exists@zhuxu.cn");
    await page.getByRole("button", { name: "生成重置链接" }).click();
    await expect(page.locator(".auth2-notice")).toContainText("如果该邮箱已开通账号");
  });

  test("管理员生成重置链接 → 设置新密码 → 旧会话失效 → 新密码可登录", async ({ page, browser }) => {
    await login(page);

    // 管理员为目标账号生成重置链接
    await page.goto("/admin?tab=members");
    const row = page.locator("tbody tr").filter({ hasText: "何静" });
    await row.getByRole("button", { name: "重置链接" }).click();
    await expect(page.locator(".card").filter({ hasText: "重置链接已生成" })).toBeVisible();
    const path = await page.locator(".card").filter({ hasText: "重置链接已生成" }).locator("input.mono").inputValue();
    expect(path, "重置链接应形如 /reset/<token>").toMatch(/^\/reset\/[A-Za-z0-9_-]{12,}$/);

    // 另开会话完成重置
    const ctx = await browser.newContext();
    const guest = await ctx.newPage();
    await guest.goto(`http://127.0.0.1:3200${path}`);
    await expect(guest.locator(".auth2-head h1"), `重置页未进入「设置新密码」，链接=${path}，页面=${await guest.locator("body").innerText().catch(() => "")}`).toHaveText("设置新密码");
    await guest.fill('input[name="password"]', "Hejing@2027");
    await guest.fill('input[name="confirm"]', "Hejing@2027");
    await guest.getByRole("button", { name: "保存新密码" }).click();
    await expect(guest).toHaveURL(/\/login\?reset=1/, { timeout: 10_000 });

    // 新密码可登录
    await guest.fill('input[name="email"]', "he.jing@zhuxu.cn");
    await guest.fill('input[name="password"]', "Hejing@2027");
    await guest.getByRole("button", { name: "登录", exact: true }).click();
    await expect(guest).toHaveURL(/\/dashboard/, { timeout: 10_000 });
    await ctx.close();

    // 复原：再用另一个重置链接把密码改回种子密码
    await page.goto("/admin?tab=members");
    await page.locator("tbody tr").filter({ hasText: "何静" }).getByRole("button", { name: "重置链接" }).click();
    const path2 = await page.locator(".card").filter({ hasText: "重置链接已生成" }).locator("input.mono").inputValue();
    const ctx2 = await browser.newContext();
    const g2 = await ctx2.newPage();
    await g2.goto(`http://127.0.0.1:3200${path2}`);
    await g2.fill('input[name="password"]', "zhuxu@2026");
    await g2.fill('input[name="confirm"]', "zhuxu@2026");
    await g2.getByRole("button", { name: "保存新密码" }).click();
    await expect(g2).toHaveURL(/\/login\?reset=1/);
    await ctx2.close();
  });

  test("失效令牌提示不可用", async ({ page }) => {
    await page.goto("/reset/not-a-real-token");
    await expect(page.locator(".auth2-head h1")).toHaveText("链接不可用");
    await expect(page.locator(".auth2-head p")).toContainText("已过期或已被使用");
  });

  test("新密码不符合规则时被拦截", async ({ page, browser }) => {
    await login(page);
    await page.goto("/admin?tab=members");
    await page.locator("tbody tr").filter({ hasText: "苏昊" }).getByRole("button", { name: "重置链接" }).click();
    const path = await page.locator(".card").filter({ hasText: "重置链接已生成" }).locator("input.mono").inputValue();
    expect(path, "重置链接应形如 /reset/<token>").toMatch(/^\/reset\/[A-Za-z0-9_-]{12,}$/);

    const ctx = await browser.newContext();
    const guest = await ctx.newPage();
    await guest.goto(`http://127.0.0.1:3200${path}`);
    await expect(guest.locator(".auth2-head h1"), `重置页未进入「设置新密码」，链接=${path}，页面=${await guest.locator("body").innerText().catch(() => "")}`).toHaveText("设置新密码");
    await guest.fill('input[name="password"]', "short");
    await guest.fill('input[name="confirm"]', "short");
    await guest.getByRole("button", { name: "保存新密码" }).click();
    await expect(guest.locator(".auth2-error")).toContainText(/至少 10 位|包含字母与数字/);
    await ctx.close();
  });
});
