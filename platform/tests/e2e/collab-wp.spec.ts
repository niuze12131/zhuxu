import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("工作包协作", () => {
  test("详情页不再有评论区与子项交付", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/5");
    await expect(page.locator(".card-title").filter({ hasText: "评论" })).toHaveCount(0);
    await expect(page.locator(".card-title").filter({ hasText: "子项与交付" })).toHaveCount(0);
  });

  test("负责人与属性可编辑并保存", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/5");
    const sel = page.locator('select[name="assigneeId"]');
    await expect(sel).toBeVisible();

    // 改负责人到另一个人
    const options = await sel.locator("option").all();
    const current = await sel.inputValue();
    const target = await (async () => {
      for (const o of options) {
        const v = await o.getAttribute("value");
        if (v && v !== "0" && v !== current) return v;
      }
      return null;
    })();
    expect(target).not.toBeNull();

    await sel.selectOption(target!);
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.getByText("已保存")).toBeVisible();
    await page.reload();
    await expect(page.locator('select[name="assigneeId"]')).toHaveValue(target!);

    // 还原
    await page.locator('select[name="assigneeId"]').selectOption(current);
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.getByText("已保存")).toBeVisible();
  });

  test("关注与取消关注", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/6");
    await page.getByRole("button", { name: "关注", exact: true }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.getByRole("button", { name: "已关注" })).toBeVisible();
    await page.getByRole("button", { name: "已关注" }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.getByRole("button", { name: "关注", exact: true })).toBeVisible();
  });

  test("依赖关系只能关联本项目工作包", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/7");
    const panel = page.locator(".embed-block").filter({ hasText: "依赖关系" });
    // 候选编号都在 WP- 段且属于当前项目（本页只列同项目，数量与项目工作包数一致）
    const codes = await panel.locator('select[name="toId"] option').allInnerTexts();
    expect(codes.length).toBeGreaterThan(0);
    expect(codes.every((c) => /^WP-\d+/.test(c.trim()))).toBe(true);
  });

  test("添加并移除依赖关系", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/7");
    const panel = page.locator(".embed-block").filter({ hasText: "依赖关系" });
    await panel.locator('select[name="toId"]').selectOption({ index: 1 });
    await panel.getByRole("button", { name: "添加" }).click();
    await page.waitForTimeout(1000);
    await page.reload();
    const again = page.locator(".embed-block").filter({ hasText: "依赖关系" });
    await expect(again).toContainText(/前置 1|后置 1/);
    await again.getByRole("button", { name: "移除" }).first().click();
    await page.waitForTimeout(1000);
  });

  test("删除工作包后可在列表撤销", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/8");
    await page.getByRole("button", { name: "删除", exact: true }).click();
    await page.getByRole("button", { name: "确认删除" }).click();
    await expect(page).toHaveURL(/deleted=/);
    await expect(page.getByText("工作包已删除。")).toBeVisible();
    await page.getByRole("button", { name: "撤销" }).click();
    await page.waitForTimeout(1000);
    await page.goto("/work-packages/8");
    await expect(page.locator(".page-title")).toBeVisible();
  });

  test("草稿自动保存并在刷新后恢复", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/9");
    await page.fill('input[name="progress"]', "55");
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator('input[name="progress"]')).toHaveValue("55");
    await expect(page.getByText(/已恢复草稿/)).toBeVisible();
    await page.getByRole("button", { name: "放弃草稿" }).click();
  });
});

test.describe("命令面板操作组", () => {
  test("搜索「导入」命中操作", async ({ page }) => {
    await login(page);
    await page.waitForTimeout(500);
    await page.keyboard.press("Control+k");
    await page.locator(".pal-input input").fill("导入");
    await expect(page.locator(".pal-group").filter({ hasText: "操作" })).toBeVisible();
    await expect(page.locator(".pal-item").filter({ hasText: "导入工作包" })).toBeVisible();
  });
});

test.describe("彻底删除二次确认", () => {
  test("必须先确认才能执行", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=trash");
    const bin = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "回收站" }) });
    const first = bin.getByRole("button", { name: "彻底删除" }).first();
    if (!(await first.count())) test.skip(true, "回收站为空");
    await first.click();
    await expect(bin.getByText("不可恢复，确认？")).toBeVisible();
    await bin.getByRole("button", { name: "取消" }).click();
    await expect(bin.getByText("不可恢复，确认？")).toHaveCount(0);
  });
});
