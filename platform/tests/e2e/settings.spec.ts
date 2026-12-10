import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("平台设置", () => {
  test("左侧分区导航与七个分区", async ({ page }) => {
    await login(page);
    await page.goto("/admin");
    const tabs = page.locator(".settings-tab");
    await expect(tabs).toHaveCount(7);
    for (const label of ["组织信息", "全局外观", "成员与权限", "数据字典", "通知与集成", "审计日志", "回收站与保留"]) {
      await expect(page.locator(".settings-tab").filter({ hasText: label })).toBeVisible();
    }
  });

  test("组织信息可编辑并持久化", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=org");
    const short = page.locator('input[name="shortName"]');
    await expect(short).toHaveValue("筑序");
    await short.fill("筑序E2E");
    await page.getByRole("button", { name: "保存组织信息" }).click();
    await expect(page.getByText("组织信息已保存")).toBeVisible();
    await page.reload();
    await expect(page.locator('input[name="shortName"]')).toHaveValue("筑序E2E");
    // 复原
    await page.locator('input[name="shortName"]').fill("筑序");
    await page.getByRole("button", { name: "保存组织信息" }).click();
    await expect(page.getByText("组织信息已保存")).toBeVisible();
  });

  test("全局外观可设为组织默认", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=appearance");
    await expect(page.locator(".set-skin")).toHaveCount(10);
    await expect(page.locator(".set-skin.is-on")).toContainText("复古纸张");
    await page.getByRole("button", { name: /指挥舱/ }).click();
    await page.getByRole("button", { name: "设为组织默认" }).click();
    await expect(page.getByText("全局外观已保存")).toBeVisible();
    // 复原
    await page.getByRole("button", { name: /复古纸张/ }).click();
    await page.getByRole("button", { name: "设为组织默认" }).click();
    await expect(page.getByText("全局外观已保存")).toBeVisible();
  });

  test("成员可设为管理员、停用后可恢复", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=members");
    const row = page.locator("tbody tr").filter({ hasText: "何静" });
    await row.getByRole("button", { name: "设为管理员" }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator("tbody tr").filter({ hasText: "何静" })).toContainText("管理员");
    await page.locator("tbody tr").filter({ hasText: "何静" }).getByRole("button", { name: "取消管理员" }).click();
    await page.waitForTimeout(900);

    const row2 = page.locator("tbody tr").filter({ hasText: "何静" });
    await row2.getByRole("button", { name: "停用" }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator("tbody tr").filter({ hasText: "何静" })).toContainText("已停用");
    await page.locator("tbody tr").filter({ hasText: "何静" }).getByRole("button", { name: "启用" }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator("tbody tr").filter({ hasText: "何静" })).toContainText("正常");
  });

  test("字典可改显示名称", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=dict");
    const first = page.locator("tbody tr").first();
    const nameInput = first.locator('input[name="name"]');
    await expect(nameInput).toHaveValue("阶段");
    await nameInput.fill("阶段E2E");
    await first.getByRole("button", { name: "保存" }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator("tbody tr").first().locator('input[name="name"]')).toHaveValue("阶段E2E");
    // 复原
    await page.locator("tbody tr").first().locator('input[name="name"]').fill("阶段");
    await page.locator("tbody tr").first().getByRole("button", { name: "保存" }).click();
    await page.waitForTimeout(900);
  });

  test("审计日志全宽展示且可筛选", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=audit");
    await expect(page.locator(".card-title").filter({ hasText: "审计日志" })).toBeVisible();
    await expect(page.locator("thead")).toContainText("说明");
    await page.locator(".audit-filters select").first().selectOption("login");
    // 筛选后仍应停在审计分区
    await expect(page).toHaveURL(/tab=audit/);
    await expect(page).toHaveURL(/action=login/);
    await expect(page.locator("tbody tr").first()).toContainText("login");
  });
});

test.describe("账户入口", () => {
  test("侧栏底部可进入我的账户（外观配置在这里）", async ({ page }) => {
    await login(page);
    const foot = page.locator("a.sidebar-foot");
    await expect(foot).toBeVisible();
    await foot.click();
    await expect(page).toHaveURL(/\/account/);
    // 账户页已拆分为分区，外观在独立 tab
    await expect(page.locator(".settings-tab").filter({ hasText: "外观" })).toBeVisible();
    await page.getByRole("link", { name: "外观", exact: true }).click();
    await expect(page).toHaveURL(/tab=appearance/);
    await expect(page.locator(".card-title").filter({ hasText: "外观" })).toBeVisible();
  });
});
