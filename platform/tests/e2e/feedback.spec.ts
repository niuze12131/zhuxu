import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("操作反馈", () => {
  test("保存通知偏好后弹出成功提示", async ({ page }) => {
    await login(page);
    await page.goto("/account?tab=notify");
    await page.getByRole("button", { name: "保存通知偏好" }).click();
    await expect(page.locator(".flash-toast")).toContainText("通知偏好已保存", { timeout: 5_000 });
  });

  test("添加成员成功有提示，移除也有提示", async ({ page }) => {
    await login(page);

    // 建一个只有自己的项目，再拉一个人进来
    await page.goto("/portfolio/new");
    await page.waitForLoadState("networkidle");
    await page.fill('input[name="name"]', "反馈测试项目");
    await page.fill('input[name="client"]', "某甲方");
    await page.getByRole("button", { name: "创建项目" }).click();
    await page.waitForURL(/\/portfolio\?created=\d+/, { timeout: 10_000 });
    await page.locator("tbody tr").filter({ hasText: "反馈测试项目" }).getByRole("button", { name: "反馈测试项目", exact: true }).click();
    await page.waitForTimeout(600);

    await page.goto("/members");
    await page.locator(".card").filter({ hasText: "添加成员" }).getByRole("button", { name: "展开" }).click();
    const name = (await page.locator('select[name="userId"] option').first().innerText()).split(" · ")[0];
    await page.locator('select[name="userId"]').selectOption({ index: 0 });
    await page.getByRole("button", { name: "加入项目" }).click();
    await expect(page.locator(".flash-toast")).toContainText(`已把 ${name} 加入项目`, { timeout: 5_000 });

    const row = page.locator("tbody tr").filter({ hasText: name }).last();
    await row.getByRole("button", { name: "移除" }).click();
    await page.getByRole("button", { name: "确认" }).click();
    await expect(page.locator(".flash-toast")).toContainText(`已移除 ${name}`, { timeout: 5_000 });
  });

  test("失败操作给出原因而不是静默", async ({ page }) => {
    await login(page);
    await page.goto("/members");
    // 把自己那一行没有移除按钮（UI 已拦截），这里验证接口级失败提示：
    // 用设置页停用自己（页面不允许），改为验证「未知皮肤」这种服务端失败路径由表单态提示
    await page.goto("/account?tab=security");
    await page.fill('input[name="current"]', "wrong-password");
    await page.fill('input[name="next"]', "Zhuxu@2027");
    await page.fill('input[name="confirm"]', "Zhuxu@2027");
    await page.getByRole("button", { name: "更新密码" }).click();
    await expect(page.locator(".state-error")).toContainText("当前密码不正确");
  });
});
