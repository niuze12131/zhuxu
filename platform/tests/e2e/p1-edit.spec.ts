import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("P1 编辑能力", () => {
  test("风险详情可编辑应对措施与状态", async ({ page }) => {
    await login(page);
    await page.goto("/risks/5");
    await page.fill('textarea[name="response"]', "E2E 更新应对措施");
    await page.locator('select[name="status"]').selectOption("handling");
    await page.getByRole("button", { name: "保存风险" }).click();
    await expect(page.locator(".flash-toast")).toContainText("风险已更新", { timeout: 5_000 });
    await page.reload();
    await expect(page.locator('textarea[name="response"]')).toHaveValue("E2E 更新应对措施");
    await expect(page.locator(".page-actions")).toContainText("处理中");
    // 还原
    await page.fill('textarea[name="response"]', "夜间施工窗口");
    await page.locator('select[name="status"]').selectOption("mitigated");
    await page.getByRole("button", { name: "保存风险" }).click();
    await expect(page.locator(".flash-toast")).toContainText("风险已更新", { timeout: 5_000 });
  });

  test("漏洞详情可编辑整改方案，并可标记风险接受", async ({ page }) => {
    await login(page);
    // 新建一条专用漏洞，避免与其他用例的「关闭」互相影响
    await page.goto("/vulns/new");
    await page.waitForTimeout(300);
    await page.fill('input[name="title"]', "E2E 漏洞（可编辑）");
    await page.fill('input[name="asset"]', "E2E 测试资产");
    await page.fill('textarea[name="description"]', "E2E 复现步骤：点击登录并观察返回");
    await page.getByRole("button", { name: "登记漏洞" }).click();
    await page.waitForURL(/\/vulns(\?created=1)?$/, { timeout: 10_000 });
    await page.getByRole("link", { name: "E2E 漏洞（可编辑）", exact: true }).first().click();
    await page.waitForURL(/\/vulns\/\d+$/, { timeout: 10_000 });

    await page.fill('textarea[name="plan"]', "E2E 整改方案：增加网关 TLS");
    await page.getByRole("button", { name: "保存漏洞" }).click();
    await expect(page.locator(".flash-toast")).toContainText("漏洞已更新", { timeout: 5_000 });
    await expect(page.getByRole("button", { name: "标记风险接受" })).toBeVisible();

    // 风险接受要有理由
    await page.getByRole("button", { name: "标记风险接受" }).click();
    await expect(page.locator(".state-error")).toContainText("理由", { timeout: 5_000 });
  });

  test("需求详情可编辑，已关闭可重开", async ({ page }) => {
    await login(page);
    await page.goto("/reqbug/7");
    await page.fill('input[name="title"]', "E2E 需求标题（改）");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("已保存", { timeout: 5_000 });
    await page.reload();
    await expect(page.locator('input[name="title"]')).toHaveValue("E2E 需求标题（改）");
    // 还原标题
    await page.fill('input[name="title"]', "短信通知模板可配置");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("已保存", { timeout: 5_000 });
  });

  test("文档可改标题/分类并删除", async ({ page }) => {
    await login(page);
    // 新建一篇专门用于删除
    await page.goto("/docs/new");
    await page.fill('input[name="title"]', "E2E 可删除文档");
    await page.getByRole("button", { name: "创建文档" }).click();
    await page.waitForURL(/\/docs\/\d+/, { timeout: 10_000 });
    await page.fill('input[name="title"]', "E2E 文档改名");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("文档已更新", { timeout: 5_000 });
    await page.getByRole("button", { name: "删除文档" }).click();
    await page.waitForURL(/\/docs$/, { timeout: 10_000 });
    await expect(page.locator("body")).not.toContainText("E2E 文档改名");
  });

  test("会议可编辑（参会人/会议结论）与删除", async ({ page }) => {
    await login(page);
    await page.goto("/meetings/new");
    await page.fill('input[name="title"]', "E2E 会议");
    await page.getByRole("button", { name: "创建会议" }).click();
    await page.waitForURL(/\/meetings\/\d+/, { timeout: 10_000 });
    await page.fill('input[name="title"]', "E2E 会议（改名）");
    await page.fill('input[name="participants"]', "周维、林岚");
    await page.fill('textarea[name="conclusion"]', "E2E 会议结论");
    await page.getByRole("button", { name: "保存会议" }).click();
    await expect(page.locator(".flash-toast")).toContainText("会议已更新", { timeout: 5_000 });
    await page.reload();
    await expect(page.locator('input[name="participants"]')).toHaveValue("周维、林岚");
    await expect(page.locator('textarea[name="conclusion"]')).toHaveValue("E2E 会议结论");

    // 两个按钮在右下角水平并排：同一行，删除在左、保存在右，且都靠右
    const saveBox = await page.getByRole("button", { name: "保存会议" }).boundingBox();
    const delBox = await page.getByRole("button", { name: "删除会议" }).boundingBox();
    expect(saveBox && delBox).toBeTruthy();
    expect(Math.abs(saveBox!.y - delBox!.y)).toBeLessThan(3);
    expect(delBox!.x).toBeLessThan(saveBox!.x);
    const cardBox = await page.locator(".card").first().boundingBox();
    expect(cardBox && delBox!.x > cardBox.x + cardBox.width / 2).toBeTruthy();

    // 删会议
    await page.getByRole("button", { name: "删除会议" }).click();
    await page.waitForURL(/\/meetings$/, { timeout: 10_000 });
  });

  test("讨论区可编辑、置顶、关闭、删除", async ({ page }) => {
    await login(page);
    await page.goto("/forum");
    await page.getByRole("link", { name: "发新帖" }).click();
    await expect(page).toHaveURL(/\/forum\/new/);
    await page.fill('input[name="title"]', "E2E 帖子");
    await page.fill('textarea[name="body"]', "E2E 帖子内容，用于验证管理操作。");
    await page.getByRole("button", { name: "发布帖子" }).click();
    await page.waitForURL(/\/forum\/\d+/, { timeout: 10_000 });

    await page.getByRole("button", { name: "编辑帖子" }).click();
    await page.fill('input[name="title"]', "E2E 帖子（改名）");
    await page.getByRole("button", { name: "保存帖子" }).click();
    await expect(page.locator(".flash-toast")).toContainText("帖子已更新", { timeout: 5_000 });

    await page.getByRole("button", { name: "置顶" }).click();
    await expect(page.locator(".flash-toast")).toContainText("已置顶", { timeout: 5_000 });
    await page.getByRole("button", { name: "关闭帖子" }).click();
    await expect(page.locator(".flash-toast")).toContainText("已关闭", { timeout: 5_000 });

    await page.getByRole("button", { name: "删除帖子" }).click();
    await page.waitForURL(/\/forum$/, { timeout: 10_000 });
  });

  test("搜索覆盖文档与成员", async ({ page }) => {
    await login(page);
    const docs = await page.evaluate(async () => (await fetch("/api/search?q=" + encodeURIComponent("需求规格"))).json());
    expect(docs.hits.some((h: { group: string }) => h.group === "文档")).toBeTruthy();
    const members = await page.evaluate(async () => (await fetch("/api/search?q=" + encodeURIComponent("林岚"))).json());
    expect(members.hits.some((h: { group: string }) => h.group === "成员")).toBeTruthy();
  });
});

test.describe("P1 交付物编辑/作废", () => {
  test("交付物可编辑、提交验收、作废重来、删除", async ({ page }) => {
    await login(page);
    await page.goto("/deliverables/new");
    await page.waitForTimeout(300);
    await page.fill('input[name="title"]', "E2E 交付物");
    await page.getByRole("button", { name: "创建交付物" }).click();
    await page.waitForURL(/\/deliverables(\?created=1)?$/, { timeout: 10_000 });
    await page.getByRole("link", { name: "E2E 交付物", exact: true }).first().click();
    await page.waitForURL(/\/deliverables\/\d+$/, { timeout: 10_000 });

    // 编辑
    await page.fill('input[name="title"]', "E2E 交付物（改名）");
    await page.getByRole("button", { name: "保存交付物" }).click();
    await expect(page.locator(".flash-toast")).toContainText("交付物已更新", { timeout: 5_000 });

    // 提交验收
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "提交验收" }).click();
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(page.locator(".page-actions")).toContainText("待验收", { timeout: 5_000 });

    // 录入验收（通过）
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "录入验收结果" }).click();
    await page.waitForTimeout(1500);
    await page.reload();
    await expect(page.locator(".page-actions")).toContainText("已验收", { timeout: 5_000 });

    // 作废
    await page.getByRole("button", { name: "作废验收，重新走流程" }).click();
    await expect(page.locator(".flash-toast")).toContainText("作废", { timeout: 5_000 });

    // 删除
    await page.getByRole("button", { name: "删除交付物" }).click();
    await page.waitForURL(/\/deliverables$/, { timeout: 10_000 });
    await expect(page.locator("body")).not.toContainText("E2E 交付物（改名）");
  });
});
