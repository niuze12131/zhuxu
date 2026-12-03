import { expect, test } from "@playwright/test";
import { login } from "./helpers";

async function createProject(page: import("@playwright/test").Page, name: string, opts?: { pm?: string; manager?: string }) {
  await page.goto("/portfolio/new");
  await page.waitForLoadState("networkidle");
  await page.fill('input[name="name"]', name);
  await page.fill('input[name="client"]', "角色测试甲方");
  if (opts?.pm) await page.locator('select[name="pmId"]').selectOption({ label: opts.pm });
  if (opts?.manager) await page.locator('select[name="managerId"]').selectOption({ label: opts.manager });
  await page.getByRole("button", { name: "创建项目" }).click();
  await page.waitForURL(/\/portfolio\?created=\d+/, { timeout: 10_000 });
}

test.describe("项目角色由全局角色决定", () => {
  test("成员页角色只读，没有下拉", async ({ page }) => {
    await login(page);
    await page.goto("/members");
    await expect(page.locator('select[name="role"]')).toHaveCount(0);
    await expect(page.locator("thead").first()).toContainText("由全局角色决定");
    // 周维是全局 PM，项目里显示项目经理
    const row = page.locator("tbody tr").filter({ hasText: "周维" }).first();
    await expect(row).toContainText("项目经理");
  });

  test("添加成员时按其全局角色入项目", async ({ page }) => {
    await login(page);
    await createProject(page, "全局角色入项目测试");

    await page.goto("/members");
    await page.locator(".card").filter({ hasText: "添加成员" }).getByRole("button", { name: "展开" }).click();
    const name = (await page.locator('select[name="userId"] option').first().innerText()).split(" · ")[0];
    await page.locator('select[name="userId"]').selectOption({ index: 0 });
    await page.getByRole("button", { name: "加入项目" }).click();
    await page.waitForTimeout(1200);

    // 林岚/陈默等全局是 member → 项目里显示「成员」
    const row = page.locator("tbody tr").filter({ hasText: name }).last();
    await expect(row).toContainText("成员");
  });

  test("平台设置把某人设为全局项目经理后，其项目内角色变 PM", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=members");
    const row = page.locator("tbody tr").filter({ hasText: "陈默" }).first();
    await row.locator('select[name="globalRole"]').selectOption("pm");
    await row.getByRole("button", { name: "保存" }).click();
    await page.waitForTimeout(1200);

    await page.goto("/members");
    const memberRow = page.locator("tbody tr").filter({ hasText: "陈默" }).first();
    await expect(memberRow).toContainText("项目经理");

    // 还原
    await page.goto("/admin?tab=members");
    const back = page.locator("tbody tr").filter({ hasText: "陈默" }).first();
    await back.locator('select[name="globalRole"]').selectOption("member");
    await back.getByRole("button", { name: "保存" }).click();
    await page.waitForTimeout(1000);
  });

  test("建项目必须指定项目经理，创建人不会自动成为 PM", async ({ page }) => {
    await login(page, "member"); // 林岚：全局成员
    await createProject(page, "指定PM测试", { pm: "周维", manager: "林岚" });

    await page.goto("/portfolio");
    await expect(page.locator("tbody")).toContainText("指定PM测试");

    // 林岚不是 PM：进入该项目后看不到「编辑项目」
    const row = page.locator("tbody tr").filter({ hasText: "指定PM测试" });
    await row.getByRole("link").first().click();
    await page.waitForTimeout(600);
    await expect(page.getByRole("link", { name: "编辑项目" })).toHaveCount(0);
  });
});
