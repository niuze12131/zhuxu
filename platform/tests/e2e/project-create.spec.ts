import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("新建项目", () => {
  test("编号由系统按 PRJ-年度-序号 自动生成，连续创建递增", async ({ page }) => {
    await login(page);

    // 表单里没有编号输入框，只有只读说明
    await page.goto("/portfolio/new");
    await expect(page.locator('input[name="code"]')).toHaveCount(0);
    await expect(page.locator(".set-form")).toContainText("按年度顺序自动分配");

    const create = async (name: string) => {
      await page.goto("/portfolio/new");
      await page.fill('input[name="name"]', name);
      await page.fill('input[name="client"]', "自动编号测试甲方");
      await page.getByRole("button", { name: "创建项目" }).click();
      await page.waitForURL(/\/overview\?created=\d+/, { timeout: 10_000 });
      await expect(page.locator(".nav-group").filter({ hasText: "当前项目" }).locator(".switch-name")).toContainText(name);
      await page.goto("/portfolio");
      const code = await page.locator("tbody tr").filter({ hasText: name }).locator("td").first().innerText();
      return code.trim();
    };

    const a = await create("自动编号A");
    const b = await create("自动编号B");

    expect(a).toMatch(/^PRJ-\d{4}-\d{3}$/);
    expect(b).toMatch(/^PRJ-\d{4}-\d{3}$/);
    const seqA = Number(a.slice(-3));
    const seqB = Number(b.slice(-3));
    expect(seqB).toBe(seqA + 1);
  });

  test("伪造 code 字段无效，仍用系统编号", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio/new");
    // 模拟恶意/旧前端注入 code 字段
    await page.evaluate(() => {
      const form = document.querySelector(".set-form") as HTMLFormElement;
      const input = document.createElement("input");
      input.name = "code";
      input.value = "PRJ-1999-001";
      form.appendChild(input);
    });
    await page.fill('input[name="name"]', "伪造编号测试项目");
    await page.fill('input[name="client"]', "某甲方");
    await page.getByRole("button", { name: "创建项目" }).click();
    await page.waitForURL(/\/overview\?created=\d+/, { timeout: 10_000 });

    await page.goto("/portfolio");
    const row = page.locator("tbody tr").filter({ hasText: "伪造编号测试项目" });
    const code = (await row.locator("td").first().innerText()).trim();
    expect(code).toMatch(/^PRJ-\d{4}-\d{3}$/);
    expect(code).not.toBe("PRJ-1999-001");
  });

  test("只读观察者看不到新建入口，直连也被拦截", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/portfolio");
    await expect(page.getByRole("link", { name: "新建项目" })).toHaveCount(0);
    await page.goto("/portfolio/new");
    await expect(page).toHaveURL(/\/portfolio\?denied=create/);
  });
});
