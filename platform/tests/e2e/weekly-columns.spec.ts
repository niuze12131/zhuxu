import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("周报", () => {
  test("六个小节与本期数字渲染", async ({ page }) => {
    await login(page);
    await page.goto("/weekly");
    for (const t of ["一、项目概况", "二、本周完成", "三、下周计划", "四、风险与问题", "五、需支持", "六、偏差与提醒"]) {
      await expect(page.locator(".card-title").filter({ hasText: t })).toBeVisible();
    }
    await expect(page.locator(".card-title").filter({ hasText: "本期数字" })).toBeVisible();
  });

  test("生成周报快照写入文档库", async ({ page }) => {
    await login(page);
    await page.goto("/weekly");
    await page.getByRole("button", { name: "生成周报快照" }).click();
    await expect(page).toHaveURL(/generated=1/);
    await expect(page.getByText("已生成周报快照")).toBeVisible();
  });
});

test.describe("列设置", () => {
  test("隐藏预估列后刷新仍生效", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    await expect(page.locator("thead th").filter({ hasText: "预估" })).toBeVisible();

    await page.getByRole("button", { name: "列设置" }).click();
    await page.locator(".pop-col").filter({ hasText: "预估" }).locator("input").uncheck();
    await page.getByRole("button", { name: "保存" }).click();
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(page.locator("thead th").filter({ hasText: "预估" })).toBeHidden();
  });
});
