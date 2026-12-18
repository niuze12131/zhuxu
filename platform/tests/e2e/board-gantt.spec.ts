import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("看板", () => {
  test("工作包视图四列齐全，卡片数与视图切换一致", async ({ page }) => {
    await login(page);
    await page.goto("/board");
    await expect(page.locator(".bv-lane")).toHaveCount(4);
    const cards = page.locator(".bv-card");
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThanOrEqual(19);
    await expect(page.locator(".page-actions")).toContainText("工作包");
    await expect(page.locator(".page-actions")).toContainText("登记事项");
    await expect(page.locator('.bv-lane[data-k="done"]')).toContainText("已完成");
    await expect(page.locator(".bv-toolbar")).toContainText("共");
  });

  test("登记事项视图合并三本台账", async ({ page }) => {
    await login(page);
    await page.goto("/board?view=reg");
    await expect(page.locator(".bv-lane")).toHaveCount(4);
    await expect(page.locator(".bv-card")).toContainText(["漏洞", "需求"]);
    await expect(page.locator("tbody")).toHaveCount(0);
  });

  test("卡片可拖拽改状态", async ({ page }) => {
    await login(page);
    await page.goto("/board");
    const card = page.locator(".bv-card").filter({ hasText: "WP-0132" });
    await expect(page.locator('.bv-lane[data-k="not_started"] .bv-card').filter({ hasText: "WP-0132" })).toHaveCount(1);
    const target = page.locator('.bv-lane[data-k="in_progress"]');
    await card.dragTo(target);
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator('.bv-lane[data-k="in_progress"] .bv-card').filter({ hasText: "WP-0132" })).toHaveCount(1);
  });

  test("搜索、按负责人筛选与隐藏已完成即时生效", async ({ page }) => {
    await login(page);
    await page.goto("/board");
    const search = page.locator('input[aria-label="搜索编号或标题"]');
    await search.fill("WP-0112");
    await expect(page.locator(".bv-card")).toHaveCount(1);
    await expect(page.locator(".bv-card")).toContainText("WP-0112");
    await expect(page.locator(".bv-toolbar-right")).toContainText("筛选后 1 /");
    await search.fill("");

    // 负责人筛选：周维负责的卡片
    await page.locator('select[aria-label="按负责人筛选"]').selectOption({ label: "周维" });
    expect(await page.locator(".bv-card").count()).toBeGreaterThan(0);
    for (const t of await page.locator(".bv-card").allInnerTexts()) expect(t).toContain("周维");

    // 隐藏已完成：四列变三列
    await page.locator('select[aria-label="按负责人筛选"]').selectOption("all");
    await page.locator(".bv-check input").check();
    await expect(page.locator(".bv-lane")).toHaveCount(3);
    await expect(page.locator('.bv-lane[data-k="done"]')).toHaveCount(0);
    await expect(page.locator(".bv-toolbar-right")).toContainText("筛选后");
  });

  test("卡片右上角菜单可改状态（不拖拽）", async ({ page }) => {
    await login(page);
    await page.goto("/board");
    const inLane = (lane: string) => page.locator(`.bv-lane[data-k="${lane}"] .bv-card`).filter({ hasText: "WP-0142" });
    await expect(inLane("not_started")).toHaveCount(1);
    await inLane("not_started").getByRole("button", { name: "改状态：WP-0142" }).click();
    await page.getByRole("menuitem", { name: "阻塞" }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(inLane("blocked")).toHaveCount(1);

    // 移回未开始，避免影响其它用例
    await inLane("blocked").getByRole("button", { name: "改状态：WP-0142" }).click();
    await page.getByRole("menuitem", { name: "未开始" }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(inLane("not_started")).toHaveCount(1);
  });
});

test.describe("时间线", () => {
  test("工作包视图渲染条形与月份刻度", async ({ page }) => {
    await login(page);
    await page.goto("/gantt");
    await expect(page.locator(".page-title")).toContainText(/\d+ 条工作包/);
    await expect(page.getByText("8月")).toBeVisible();
    // 图例必须解释红线：今日线
    await expect(page.locator(".toolbar").getByText("今日线")).toBeVisible();
  });

  test("月份刻度按东八区显示且不重叠", async ({ page }) => {
    await login(page);
    await page.waitForTimeout(1000);
    await page.locator(".switch-btn").click();
    await page.getByRole("menuitem", { name: /园区能耗监测二期/ }).click();
    await expect(page.locator(".switch-name")).toContainText("园区能耗监测二期");
    await page.goto("/gantt");

    const labels = page.locator("[data-month]");
    await expect(labels.first()).toHaveText("12月");
    const boxes = await labels.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    expect(boxes.length).toBeGreaterThanOrEqual(6);
    const xs = boxes.map((b) => Math.round(b.x));
    expect(new Set(xs).size).toBe(xs.length);
  });

  test("登记事项视图只显示台账区间条", async ({ page }) => {
    await login(page);
    await page.goto("/gantt?scope=reg");
    await expect(page.locator(".page-title")).toContainText("条登记事项");
    await expect(page.getByRole("link", { name: /工作包/ }).first()).toBeVisible();
  });
});

test.describe("看板拖拽权限", () => {
  test("观察者卡片不可拖动，也没有推进按钮", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/board");
    const movable = await page.locator(".bv-card.is-movable").count();
    expect(movable).toBe(0);
    await expect(page.getByRole("button", { name: /改状态/ })).toHaveCount(0);
  });

  test("登记事项视图为只读看板", async ({ page }) => {
    await login(page);
    await page.goto("/board?view=reg");
    expect(await page.locator(".bv-card.is-movable").count()).toBe(0);
  });
});

test.describe("计划基线", () => {
  test("设基线：填理由后版本递增，甘特按钮反映新版本", async ({ page }) => {
    await login(page);
    await page.goto("/gantt");

    const readVersion = async () => {
      const text = (await page.getByRole("button", { name: /设基线/ }).first().textContent()) ?? "";
      return Number(text.match(/v(\d+)/)?.[1] ?? 0);
    };
    const before = await readVersion();
    expect(before).toBeGreaterThan(0);

    await page.getByRole("button", { name: /设基线/ }).first().click();
    await page.fill('input[name="reason"]', "E2E：范围调整后重设基线，便于后续跟踪偏差");
    await page.getByRole("button", { name: "确认设基线" }).click();

    await expect(page.locator(".flash-toast")).toContainText("已设定基线 v", { timeout: 10_000 });
    await page.reload();
    expect(await readVersion()).toBe(before + 1);
  });
});

test.describe("甘特拖拽改期", () => {
  test("拖动整条延后：位置变化并持久化", async ({ page }) => {
    await login(page);
    await page.goto("/gantt");

    const bars = page.locator("[data-drag-wp]");
    await expect(bars.first()).toBeVisible();
    const idx = 3;
    const before = await bars.nth(idx).boundingBox();
    expect(before).not.toBeNull();

    await page.mouse.move(before!.x + before!.width / 2, before!.y + before!.height / 2);
    await page.mouse.down();
    await page.mouse.move(before!.x + before!.width / 2 + 160, before!.y + before!.height / 2, { steps: 10 });
    await page.mouse.up();

    // 等保存 + 服务端重渲染
    await page.waitForTimeout(1500);
    const afterDrag = await page.locator("[data-drag-wp]").nth(idx).boundingBox();
    expect(afterDrag!.x - before!.x).toBeGreaterThan(20);

    // 刷新后仍在新的位置（说明已落库，而不是仅本地位移）
    await page.reload();
    const afterReload = await page.locator("[data-drag-wp]").nth(idx).boundingBox();
    expect(Math.abs(afterReload!.x - afterDrag!.x)).toBeLessThanOrEqual(2);
  });

  test("只读观察者看到的甘特条不可拖动", async ({ page }) => {
    await login(page, "viewer");
    await page.goto("/gantt");
    // 观察者没有归档页权限，但甘特可读；拖拽属性仍存在但 canDrag=false，位置不会变化
    const bar = page.locator("[data-drag-wp]").first();
    if (await bar.count()) {
      const before = await bar.boundingBox();
      await page.mouse.move(before!.x + 10, before!.y + 5);
      await page.mouse.down();
      await page.mouse.move(before!.x + 160, before!.y + 5, { steps: 6 });
      await page.mouse.up();
      await page.waitForTimeout(600);
      const after = await page.locator("[data-drag-wp]").first().boundingBox();
      expect(Math.abs(after!.x - before!.x)).toBeLessThanOrEqual(2);
    }
  });
});
