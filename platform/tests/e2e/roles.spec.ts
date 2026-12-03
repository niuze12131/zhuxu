import { expect, test } from "@playwright/test";
import { login } from "./helpers";

/** 建一个只有 2 人的项目，用于演示/验证成员增删 */
async function createFreshProject(page: import("@playwright/test").Page, name: string) {
  await page.goto("/portfolio/new");
  await page.fill('input[name="name"]', name);
  await page.fill('input[name="client"]', "角色测试甲方");
  await page.getByRole("button", { name: "创建项目" }).click();
  await page.waitForURL(/\/overview\?created=\d+/, { timeout: 10_000 });
}

test.describe("成员与角色管理", () => {
  test("新项目可添加成员并指定角色，改角色与移除生效", async ({ page }) => {
    await login(page);
    await createFreshProject(page, "角色管理测试项目");

    await page.goto("/members");
    await page.locator(".card").filter({ hasText: "添加成员" }).getByRole("button", { name: "展开" }).click();

    // 新项目只有创建者，候选里应有其他人
    const candidate = page.locator('select[name="userId"] option').first();
    const name = (await candidate.innerText()).split(" · ")[0];
    await page.locator('select[name="userId"]').selectOption({ index: 0 });
    await page.locator('form[action] select[name="role"]').first().selectOption("viewer");
    await page.getByRole("button", { name: "加入项目" }).click();
    await page.waitForTimeout(1200);

    const row = page.locator("tbody tr").filter({ hasText: name }).last();
    await expect(row).toBeVisible();
    await expect(row.locator('select[name="role"]')).toHaveValue("viewer");

    // 升级为成员
    await row.locator('select[name="role"]').selectOption("member");
    await page.waitForTimeout(1200);
    await page.reload();
    const row2 = page.locator("tbody tr").filter({ hasText: name }).last();
    await expect(row2.locator('select[name="role"]')).toHaveValue("member");

    // 移除
    await row2.getByRole("button", { name: "移除" }).click();
    await page.getByRole("button", { name: "确认" }).click();
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(page.locator("tbody tr").filter({ hasText: name })).toHaveCount(0);
  });

  test("最后一名项目经理不能被降级或移除", async ({ page }) => {
    await login(page);
    await createFreshProject(page, "最后PM保护测试");
    await page.goto("/members");

    const self = page.locator("tbody tr").filter({ hasText: "（我）" }).first();
    await expect(self.locator('select[name="role"]')).toBeDisabled();
    await expect(self).toContainText("不能移除自己");
  });

  test("普通成员看不到管理入口与角色下拉", async ({ page }) => {
    await login(page, "member");
    await page.goto("/members");
    await expect(page.locator(".card").filter({ hasText: "添加成员" })).toHaveCount(0);
    await expect(page.locator(".card").filter({ hasText: "邀请新成员" })).toHaveCount(0);
    await expect(page.locator('tbody select[name="role"]')).toHaveCount(0);
    await expect(page.locator(".page-sub")).toContainText("仅项目经理可管理");
  });

  test("账户页展示平台角色与各项目角色", async ({ page }) => {
    await login(page);
    await page.goto("/account?tab=roles");
    const card = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "我的角色" }) });
    await expect(card).toContainText("平台角色");
    await expect(card).toContainText("平台管理员");
    await expect(card).toContainText("项目经理");
    await expect(card).toContainText("PRJ-");
  });
});

test.describe("角色服务端校验", () => {
  test("服务端拒绝把最后一名 PM 降级（绕过 UI 也不行）", async ({ page }) => {
    await login(page);
    await createFreshProject(page, "服务端PM校验");
    await page.goto("/members");

    // 直接构造请求：把当前唯一 PM 改成 viewer
    const row = page.locator("tbody tr").filter({ hasText: "（我）" }).first();
    const memberId = await row.locator('select[name="role"]').evaluate((el) => {
      const form = el.closest("form") as HTMLFormElement;
      return (form.querySelector('input[name="memberId"]') as HTMLInputElement).value;
    });
    const projectId = await page.locator('form[action] input[name="projectId"]').first().inputValue().catch(() => "");

    // 通过页面内 fetch 提交表单（模拟绕过 disabled 的直接调用）
    const res = await page.evaluate(
      async ({ memberId }) => {
        const form = document.querySelector(`input[name="memberId"][value="${memberId}"]`)?.closest("form") as HTMLFormElement;
        const fd = new FormData(form);
        fd.set("role", "viewer");
        const action = form.getAttribute("action") ?? location.pathname;
        const r = await fetch(action, { method: "POST", body: fd });
        return { status: r.status, action };
      },
      { memberId },
    );
    expect([200, 303]).toContain(res.status);

    // 角色应仍是项目经理
    await page.reload();
    const after = page.locator("tbody tr").filter({ hasText: "（我）" }).first();
    await expect(after.locator('select[name="role"]')).toHaveValue("pm");
  });
});
