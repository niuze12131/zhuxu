import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("周报", () => {
  test("七个小节与本期数字渲染", async ({ page }) => {
    await login(page);
    await page.goto("/weekly");
    for (const t of ["一、项目概况", "二、本周完成与到期", "三、本周进展备注", "四、下周计划", "五、风险与问题", "六、需支持", "七、偏差与提醒"]) {
      await expect(page.locator(".card-title").filter({ hasText: t })).toBeVisible();
    }
    await expect(page.locator(".card-title").filter({ hasText: "本期数字" })).toBeVisible();
  });

  test("周报展示子工作包层级与本周备注", async ({ page }) => {
    await login(page);
    // 建父包
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 周报父任务");
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
    const parentId = Number(page.url().match(/work-packages\/(\d+)/)?.[1]);
    const parentCode = (await page.locator(".page-sub").innerText()).match(/WP-\d+/)?.[0] ?? "";

    // 子包并完成
    await page.goto(`/work-packages/new?parent=${parentId}`);
    await page.fill('input[name="subject"]', "E2E 周报子任务");
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
    await page.locator('input[name="status"][value="done"]').check();
    await page.fill('input[name="progress"]', "100");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("工作包已保存", { timeout: 5_000 });

    // 子包上写一条备注
    await page.fill('textarea[name="body"]', "E2E 周报备注：接口联调完成，等待验收");
    await page.getByRole("button", { name: "添加备注" }).click();
    await expect(page.locator(".note-item")).toContainText("E2E 周报备注", { timeout: 5_000 });

    await page.goto("/weekly");
    await expect(page.locator(".card-title").filter({ hasText: "本周进展备注" })).toBeVisible();
    await expect(page.locator(".card").filter({ hasText: "本周进展备注" })).toContainText("E2E 周报备注：接口联调完成，等待验收");
    await expect(page.locator(".card").filter({ hasText: "本周完成与到期" })).toContainText(parentCode);
    await expect(page.locator(".card").filter({ hasText: "本周完成与到期" })).toContainText("E2E 周报子任务");
    await expect(page.locator(".card").filter({ hasText: "本周完成与到期" })).toContainText("完成于");
    await expect(page.locator(".card").filter({ hasText: "本周完成与到期" })).toContainText("负责人");
  });

  test("生成周报快照写入文档库", async ({ page }) => {
    await login(page);
    await page.goto("/weekly");
    await page.getByRole("button", { name: "生成周报快照" }).click();
    await expect(page).toHaveURL(/generated=1/);
    await expect(page.getByText("已生成周报快照")).toBeVisible();

    // 快照正文包含层级与进展备注
    await page.goto("/docs");
    await page.locator('a[href^="/docs/"]').filter({ hasText: "项目周报" }).first().click();
    await expect(page.locator(".doc-body")).toContainText("本周进展备注");
  });
});

test.describe("周报发送", () => {
  test("发送给成员：生成快照并给出已发送反馈", async ({ page }) => {
    await login(page);
    await page.goto("/weekly");

    // 站内确认弹窗（不再用浏览器 confirm）
    await page.getByRole("button", { name: "发送给成员" }).click();
    const dialog = page.locator(".modal");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "确认发送" }).click();

    await expect(page).toHaveURL(/sent=1/, { timeout: 15_000 });
    await expect(page.locator(".state-error")).toContainText("周报已发送");

    // 快照落到文档库
    await page.goto("/docs");
    await expect(page.locator("tbody").filter({ hasText: "项目周报" }).first()).toBeVisible();
  });
});

test.describe("周报汇总", () => {
  test("进展备注完整展示，不截断", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/5");
    const long = "E2E 全文备注：" + "这是用于验证不会被省略号截断的详细进展说明，".repeat(16) + "【结尾标记-不可省略】";
    await page.locator('textarea[name="body"]').first().fill(long);
    await page.getByRole("button", { name: "添加备注" }).click();
    await expect(page.locator(".note-item").filter({ hasText: "【结尾标记-不可省略】" })).toBeVisible({ timeout: 8_000 });

    await page.goto("/weekly");
    await expect(page.locator("body")).toContainText("【结尾标记-不可省略】");
    await page.goto("/weekly/all");
    await expect(page.locator(".report-section").filter({ hasText: "本周关键进展" })).toContainText("【结尾标记-不可省略】");
    await expect(page.locator(".report-section").filter({ hasText: "本周关键进展" })).not.toContainText("…");
  });

  test("导出 PDF 下载文件", async ({ page }) => {
    await login(page);
    await page.goto("/weekly/all");
    const dl = page.waitForEvent("download", { timeout: 60_000 });
    await page.getByRole("button", { name: "导出 PDF" }).click();
    const file = await dl;
    expect(file.suggestedFilename()).toMatch(/^weekly-summary-\d{4}-\d{2}-\d{2}\.pdf$/);

    // 单项目周报也有导出入口
    await page.goto("/weekly");
    await expect(page.getByRole("button", { name: "导出 PDF" })).toBeVisible();
  });

  test("周报完整展示本周全部完成项（不截断）", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 批量父任务");
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
    const parentId = Number(page.url().match(/work-packages\/(\d+)/)?.[1]);

    for (let i = 1; i <= 5; i++) {
      await page.goto(`/work-packages/new?parent=${parentId}`);
      await page.fill('input[name="subject"]', `E2E 批量完成-${i}`);
      await page.getByRole("button", { name: "创建工作包", exact: true }).click();
      await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
      await page.locator('input[name="status"][value="done"]').check();
      await page.fill('input[name="progress"]', "100");
      await page.getByRole("button", { name: "保存", exact: true }).click();
      await expect(page.locator(".flash-toast")).toContainText("工作包已保存", { timeout: 8_000 });
    }

    await page.goto("/weekly/all");
    const progress = page.locator(".report-section").filter({ hasText: "本周关键进展" });
    for (let i = 1; i <= 5; i++) {
      await expect(progress).toContainText(`E2E 批量完成-${i}`);
    }
    await expect(progress).toContainText("负责人");
    await expect(progress).toContainText("完成于");
  });

  test("同一工作包只显示一处负责人，本周备注全部展示", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 重复备注工作包");
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });

    for (const text of ["E2E 合并备注-第一条", "E2E 合并备注-第二条"]) {
      await page.locator('textarea[name="body"]').first().fill(text);
      await page.getByRole("button", { name: "添加备注" }).click();
      await expect(page.locator(".note-item").filter({ hasText: text })).toBeVisible({ timeout: 8_000 });
    }

    await page.goto("/weekly/all");
    const items = page.locator(".report-progress-list > li").filter({ hasText: "E2E 重复备注工作包" });
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText("E2E 合并备注-第一条");
    await expect(items.first()).toContainText("E2E 合并备注-第二条");
    const text = await items.first().innerText();
    expect((text.match(/负责人/g) ?? []).length).toBe(1);
    expect(text).not.toContain("——");
    await expect(page.locator(".report-quote span")).toHaveCount(0);
  });

  test("所有未完成工作包都进入下周重点（逾期/未来/未排期）", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 逾期结转任务");
    await page.fill('input[name="startDate"]', "2026-12-01");
    await page.fill('input[name="dueDate"]', "2026-12-02");
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });

    // 以后到期的
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 未来任务");
    await page.fill('input[name="startDate"]', "2027-06-01");
    await page.fill('input[name="dueDate"]', "2027-06-02");
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
    await page.locator('textarea[name="body"]').first().fill("E2E 未来任务备注");
    await page.getByRole("button", { name: "添加备注" }).click();
    await expect(page.locator(".note-item").filter({ hasText: "E2E 未来任务备注" })).toBeVisible({ timeout: 8_000 });

    // 未排期的
    await page.goto("/work-packages/new");
    await page.fill('input[name="subject"]', "E2E 未排期任务");
    await page.getByRole("button", { name: "创建工作包", exact: true }).click();
    await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });

    await page.goto("/weekly");
    const next = page.locator(".card").filter({ hasText: "下周计划" });
    await expect(next).toContainText("E2E 逾期结转任务");
    await expect(next).toContainText("结转");
    await expect(next).toContainText("E2E 未来任务");
    await expect(next).toContainText("后续");
    await expect(next).toContainText("E2E 未排期任务");
    await expect(next).toContainText("未排期");

    await page.goto("/weekly/all");
    const reportNext = page.locator(".report-section").filter({ hasText: "下周重点" });
    await expect(reportNext).toContainText("E2E 逾期结转任务");
    await expect(reportNext).toContainText("结转");
    await expect(reportNext).toContainText("E2E 未来任务");
    await expect(reportNext).toContainText("后续");
    await expect(reportNext).toContainText("E2E 未来任务备注");
    await expect(reportNext).toContainText("E2E 未排期任务");
    await expect(reportNext).toContainText("未排期");
  });

  test("全部项目周报一览可按项目切换查看", async ({ page }) => {
    await login(page);
    await page.goto("/weekly/all");
    await expect(page.locator(".page-title")).toContainText("周报汇总");
    await expect(page.locator(".report-h").filter({ hasText: "项目进展" })).toBeVisible();
    await expect(page.locator(".report-summary")).toContainText("本周摘要");
    const rows = page.locator(".report-table tbody tr");
    expect(await rows.count()).toBeGreaterThanOrEqual(8);
    await expect(page.locator(".report-table")).toContainText("暂无工作包");

    // 03 风险与问题、04 需要支持 上下排列，不并排
    const risk = await page.locator(".report-h").filter({ hasText: "风险与问题" }).boundingBox();
    const support = await page.locator(".report-h").filter({ hasText: "需要支持" }).boundingBox();
    expect(risk && support).toBeTruthy();
    expect(support!.y).toBeGreaterThan(risk!.y + 10);
    expect(Math.abs(support!.x - risk!.x)).toBeLessThan(2);

    const first = rows.first();
    const name = (await first.locator("td").first().innerText()).split("\n")[0].trim();
    await first.getByRole("button", { name: /的周报/ }).click();
    await expect(page).toHaveURL(/\/weekly$/, { timeout: 10_000 });
    await expect(page.locator(".switch-name")).toContainText(name);
    await expect(page.locator(".page-title")).toContainText("周报");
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
