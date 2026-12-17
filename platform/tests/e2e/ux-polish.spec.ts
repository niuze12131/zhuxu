import { expect, test } from "@playwright/test";
import { login } from "./helpers";

/**
 * 本轮五项补齐的回归：批量稍后、基线偏差、通知筛选、发件箱、组织公开可见性。
 */

test.describe("批量稍后提醒", () => {
  test("勾选两条后批量稍后 1 天，反馈条数正确", async ({ page }) => {
    await login(page);
    await page.goto("/reminders");

    const boxes = page.locator(".rem-row input[type=checkbox]");
    await expect(boxes.first()).toBeVisible();
    expect(await boxes.count()).toBeGreaterThanOrEqual(2);
    await boxes.nth(0).check();
    await boxes.nth(1).check();

    await page.locator("#rem-bulk select[name=days]").selectOption("1");
    await page.getByRole("button", { name: "勾选项稍后" }).click();
    await expect(page.locator(".flash-toast")).toContainText("已把 2 条提醒稍后 1 天", { timeout: 8_000 });
  });
});

test.describe("整组稍后", () => {
  test("分组头一次性把整组顺延", async ({ page }) => {
    await login(page);
    await page.goto("/reminders");
    const bucket = page.locator(".rem-bucket").filter({ hasText: "已逾期" }).first();
    await expect(bucket).toBeVisible();
    await bucket.locator('select[name="days"]').selectOption("1");
    await bucket.getByRole("button", { name: "整组稍后" }).click();
    await expect(page.locator(".flash-toast")).toContainText(/已把「已逾期」\d+ 条稍后 1 天/, { timeout: 10_000 });
  });
});

test.describe("甘特基线偏差", () => {
  test("偏差视图展示基线与当前区间、偏差天数", async ({ page }) => {
    await login(page);
    await page.goto("/gantt?scope=delay");

    await expect(page.locator("th").filter({ hasText: "基线区间" })).toBeVisible();
    await expect(page.locator("th").filter({ hasText: "当前区间" })).toBeVisible();
    await expect(page.locator("th").filter({ hasText: "完成偏差" })).toBeVisible();
    await expect(page.locator("th").filter({ hasText: "较上一版" })).toBeVisible();

    const rows = page.locator("tbody tr");
    await expect(rows.first()).toBeVisible();
    expect(await rows.count()).toBeGreaterThan(0);
    // 基线版本历史（种子已有一版）
    await expect(page.locator(".card-body").filter({ hasText: "基线版本历史" }).first()).toBeVisible();
  });
});

test.describe("通知面板类型筛选", () => {
  test("发送周报后，成员在通知面板按「周报」可筛出该条", async ({ page, browser }) => {
    await login(page);
    await page.goto("/weekly");
    await page.getByRole("button", { name: "发送给成员" }).click();
    // 站内确认弹窗（不再用浏览器 confirm）
    const dialog = page.locator(".modal");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "确认发送" }).click();
    await expect(page).toHaveURL(/sent=1/, { timeout: 15_000 });

    const ctx = await browser.newContext();
    const member = await ctx.newPage();
    await login(member, "member");
    await member.locator('button[title="通知"]').click();
    await expect(member.locator(".notify-panel")).toBeVisible();

    const weeklyChip = member.locator(".np-kinds").getByRole("tab", { name: /周报/ });
    await weeklyChip.click();
    await expect(weeklyChip).toHaveAttribute("aria-selected", "true");
    await expect(member.locator(".notify-panel")).toContainText("周报", { timeout: 8_000 });
    await ctx.close();
  });
});

test.describe("发件箱投递面板", () => {
  test("管理员可见通道状态与立即投递/重试按钮", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=notify");
    const card = page
      .locator("section.card")
      .filter({ has: page.locator(".card-title", { hasText: "通知发件箱" }) })
      .first();
    await expect(card).toBeVisible();
    await expect(card).toContainText("通道：");
    await expect(card.getByRole("button", { name: "立即投递" })).toBeVisible();
    await expect(card.getByRole("button", { name: "重试失败" })).toBeVisible();
  });
});

test.describe("发件箱单条重发与正文", () => {
  test("关闭漏洞产生消息后，可展开正文并重发单条", async ({ page }) => {
    await login(page);

    // 自建一条漏洞再关闭：不依赖种子漏洞的关闭状态（其他用例会先关掉它们）
    await page.goto("/vulns/new");
    await page.fill('input[name="title"]', "E2E 发件箱探测漏洞");
    await page.fill('input[name="asset"]', "发件箱探测");
    await page.fill('textarea[name="description"]', "用于验证发件箱正文与单条重发");
    await page.getByRole("button", { name: "登记漏洞" }).click();
    // 登记后回到列表，再点进刚建的那条
    await page.waitForURL(/\/vulns\?created=1/, { timeout: 10_000 });
    await page.getByRole("link", { name: "E2E 发件箱探测漏洞" }).first().click();
    await page.waitForURL(/\/vulns\/\d+/, { timeout: 10_000 });
    await page.fill('textarea[name="retestResult"]', "已复测通过，确认关闭并归档");
    await page.getByRole("button", { name: "确认关闭" }).click();
    await page.waitForTimeout(1200);

    await page.goto("/admin?tab=notify");
    const card = page
      .locator("section.card")
      .filter({ has: page.locator(".card-title", { hasText: "通知发件箱" }) })
      .first();
    await expect(card).toBeVisible();
    await expect(card.locator("tbody tr").first()).toBeVisible();

    // 正文可展开
    await card.locator("tbody details summary").first().click();
    await expect(card.locator("tbody details pre").first()).toBeVisible();

    // 单条重发（非 pending 行才有按钮）
    const requeue = card.getByRole("button", { name: "重发" }).first();
    if (await requeue.count()) {
      await requeue.click();
      await expect(page.locator(".flash-toast")).toContainText(/重新入队|消息不存在/, { timeout: 8_000 });
    }
  });
});

test.describe("基线趋势与导出", () => {
  test("趋势矩阵按版本展开，CSV 导出可用", async ({ page }) => {
    await login(page);
    await page.goto("/gantt?scope=trend");
    await expect(page.getByRole("link", { name: "导出 CSV" })).toBeVisible();
    await expect(page.locator("th").filter({ hasText: /^v\d+$/ }).first()).toBeVisible();

    // 全量模式（>8 版时的入口参数）也能正常渲染
    await page.goto("/gantt?scope=trend&all=1");
    await expect(page.locator("th").filter({ hasText: /^v\d+$/ }).first()).toBeVisible();

    const res = await page.request.get("/api/export?type=baseline");
    expect(res.status()).toBe(200);
    const csv = await res.text();
    expect(csv.split("\n")[0]).toContain("基线版本");
    expect(csv).toContain("较上一版(天)");
  });
});

test.describe("组织内公开可见性", () => {
  test("行菜单切换可见性需确认；公开后非成员可读不可写；可改回", async ({ page, browser }) => {
    const target = "办公园区网络改造";
    await login(page);
    await page.goto("/portfolio");
    const row = page.locator("tbody tr").filter({ hasText: target }).first();
    await expect(row).toBeVisible();

    // 1) 点「设为公开」→ 站内确认弹窗（不再用浏览器 confirm）；取消不改动
    await row.getByRole("button", { name: "设为公开" }).click();
    const dialog = page.locator(".modal");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("设为组织内公开");
    await dialog.getByRole("button", { name: "取消" }).click();
    await expect(page.locator(".modal")).toHaveCount(0);
    await expect(row.getByRole("button", { name: "设为公开" })).toBeVisible();

    // 2) 确认后设为组织内公开
    await row.getByRole("button", { name: "设为公开" }).click();
    await page.locator(".modal").getByRole("button", { name: "确认公开" }).click();
    await expect(page.locator(".flash-toast")).toContainText("已设为组织内公开", { timeout: 8_000 });

    // 3) 非成员（只读观察者，只属于另一个项目）可见可读，但写操作被拒
    const ctx = await browser.newContext();
    const viewer = await ctx.newPage();
    await login(viewer, "viewer");
    await viewer.goto("/portfolio");
    await expect(viewer.locator("tbody")).toContainText(target);
    await viewer.locator("button", { hasText: target }).first().click();
    await viewer.waitForTimeout(1200);
    await expect(viewer).toHaveURL(/\/overview/);
    await expect(viewer.locator(".page-sub").first()).toContainText("组织内公开 · 只读");

    await viewer.goto("/work-packages");
    await expect(viewer.locator(".page-sub").first()).toContainText("组织内公开 · 只读");

    await viewer.goto("/work-packages/new");
    await expect(viewer).toHaveURL(/denied=create/, { timeout: 8_000 });
    await ctx.close();

    // 4) 用行菜单改回仅成员（收紧权限不需要确认），避免影响后续用例
    await row.getByRole("button", { name: "改为仅成员" }).click();
    await expect(page.locator(".flash-toast")).toContainText("已改为仅成员可见", { timeout: 8_000 });
  });
});
