import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const SHOTS = process.env.SHOTS === "1";

test.describe("截图", () => {
  test.skip(!SHOTS, "设置 SHOTS=1 才生成截图");

  test("保存视图菜单", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages?status=blocked");
    await page.getByRole("button", { name: /视图/ }).click();
    await page.screenshot({ path: "screenshots/11-saved-views.png", fullPage: false });
  });

  test("批量选择与撤销", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    await page.locator("tbody tr").filter({ hasText: "WP-0132" }).locator("[data-row-check]").click();
    await page.locator("tbody tr").filter({ hasText: "WP-0133" }).locator("[data-row-check]").click();
    await page.screenshot({ path: "screenshots/12-bulk-bar.png", fullPage: false });
  });

  test("看板（工作包 / 登记事项）", async ({ page }) => {
    await login(page);
    await page.goto("/board");
    await page.screenshot({ path: "screenshots/14-board.png" });
    await page.goto("/board?view=reg");
    await page.screenshot({ path: "screenshots/15-board-reg.png" });
  });

  test("时间线（工作包 / 登记事项）", async ({ page }) => {
    await login(page);
    await page.goto("/gantt");
    await page.screenshot({ path: "screenshots/16-gantt.png" });
    await page.goto("/gantt?scope=reg");
    await page.screenshot({ path: "screenshots/17-gantt-reg.png" });
  });

  test("新建项目", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "screenshots/44-portfolio-new.png" });
    await page.getByRole("link", { name: "新建项目" }).click();
    await page.waitForTimeout(600);
    await expect(page.locator('select[name="pmId"]')).toBeVisible();
    await page.screenshot({ path: "screenshots/45-new-project.png" });
  });

  test("成员与角色", async ({ page }) => {
    await login(page);
    await page.goto("/members");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "screenshots/46-members-roles.png" });
    await page.goto("/account?tab=roles");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "screenshots/47-account-roles.png" });
  });

  test("注册与邀请", async ({ page }) => {
    await page.goto("/register");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "screenshots/48-register.png" });

    await page.goto("/login");
    await login(page);
    await page.goto("/members");
    const card = page.locator(".card").filter({ hasText: "邀请新成员" });
    await card.getByRole("button", { name: "展开" }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: "screenshots/49-invite.png", fullPage: true });
  });

  test("忘记密码", async ({ page }) => {
    await page.goto("/forgot");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "screenshots/50-forgot.png" });
  });

  test("登录页", async ({ page }) => {
    await page.goto("/login");
    await page.waitForTimeout(600);
    await page.screenshot({ path: "screenshots/00-login.png" });
  });

  test("周报", async ({ page }) => {
    await login(page);
    await page.goto("/weekly");
    await page.screenshot({ path: "screenshots/18-weekly.png", fullPage: true });
  });

  test("列设置", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    await page.getByRole("button", { name: "列设置" }).click();
    await page.screenshot({ path: "screenshots/19-columns.png" });
  });

  test("讨论区与会议", async ({ page }) => {
    await login(page);
    await page.goto("/forum");
    await page.screenshot({ path: "screenshots/20-forum.png" });
    await page.goto("/meetings/1");
    await page.screenshot({ path: "screenshots/21-meeting.png" });
  });

  test("命令面板与导出", async ({ page }) => {
    await login(page);
    await page.waitForTimeout(500);
    await page.keyboard.press("Control+k");
    await page.locator(".pal-input input").fill("门禁");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "screenshots/22-palette.png" });
    await page.keyboard.press("Escape");
    await page.goto("/work-packages");
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "导出" }).click();
    await page.screenshot({ path: "screenshots/23-export.png" });
  });

  test("项目总览与概览", async ({ page }) => {
    await login(page);
    await page.goto("/portfolio");
    await page.screenshot({ path: "screenshots/24-portfolio.png" });
    await page.goto("/overview");
    await page.screenshot({ path: "screenshots/25-overview.png" });
  });

  test("成员与维保", async ({ page }) => {
    await login(page);
    await page.goto("/members");
    await page.screenshot({ path: "screenshots/26-members.png" });
    await page.goto("/warranty");
    await page.screenshot({ path: "screenshots/27-warranty.png" });
  });

  test("导入向导", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/import");
    await page.screenshot({ path: "screenshots/28-import.png" });
  });

  test("我的账户", async ({ page }) => {
    await login(page);
    for (const tab of ["profile", "security", "appearance", "notify", "roles"] as const) {
      await page.goto(`/account?tab=${tab}`);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `screenshots/29-account-${tab}.png` });
    }
  });

  test("编辑项目与新建工作包", async ({ page }) => {
    await login(page);
    await page.goto("/overview/edit");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "screenshots/52-project-edit.png" });
    await page.goto("/work-packages/new");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "screenshots/53-wp-new.png" });
  });

  test("平台设置各分区", async ({ page }) => {
    await login(page);
    for (const tab of ["org", "appearance", "members", "dict"] as const) {
      await page.goto(`/admin?tab=${tab}`);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `screenshots/30-admin-${tab}.png` });
    }
  });

  test("文档详情与附件", async ({ page }) => {
    await login(page);
    await page.goto("/docs");
    await page.getByRole("link", { name: "需求规格说明书 v1.2" }).click();
    await page.screenshot({ path: "screenshots/31-doc-detail.png" });
  });

  test("审计筛选", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=audit");
    await page.locator(".audit-filters select").first().selectOption("login");
    await page.waitForTimeout(700);
    await page.screenshot({ path: "screenshots/32-audit.png" });
  });

  test("发件箱与导出格式", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=notify");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "screenshots/33-outbox.png" });
    await page.goto("/work-packages");
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "导出" }).click();
    await page.screenshot({ path: "screenshots/34-export-format.png" });
  });

  test("通知通道配置", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=notify");
    const card = page.locator(".card").filter({ hasText: "通知通道" });
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({ path: "screenshots/35-integration.png" });
  });

  test("详情浮层与长列表", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages?status=blocked");
    await page.getByRole("link", { name: "硬件到货与部署" }).click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: "screenshots/36-peek.png" });
    await page.goto("/work-packages?size=100");
    await page.waitForTimeout(600);
    await page.screenshot({ path: "screenshots/37-list-100.png" });
  });

  test("通知面板", async ({ page }) => {
    await login(page);
    await page.goto("/dashboard");
    await page.locator(".topbar-right button[title='通知']").click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: "screenshots/38-notify.png" });
  });

  test("移动端看板", async ({ page }) => {
    await login(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/board");
    await page.waitForTimeout(600);
    await page.screenshot({ path: "screenshots/39-mobile-board.png", fullPage: false });
  });

  test("附件预览", async ({ page }) => {
    await login(page);
    // 先用当前页面截一张真实尺寸的 PNG 作为示例附件
    await page.goto("/work-packages");
    const demo = "/tmp/preview-demo.png";
    await page.screenshot({ path: demo });

    await page.goto("/docs");
    await page.getByRole("link", { name: "验收材料清单" }).click();
    await page.setInputFiles('input[name="file"]', demo);
    await page.getByRole("button", { name: "上传", exact: true }).click();
    await page.waitForTimeout(1600);
    await page.reload();
    await page.getByRole("link", { name: "preview-demo.png" }).first().click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: "screenshots/40-preview.png" });
  });

  test("打印视图", async ({ page }) => {
    await login(page);
    await page.goto("/weekly");
    await page.emulateMedia({ media: "print" });
    await page.waitForTimeout(400);
    await page.screenshot({ path: "screenshots/41-print.png", fullPage: true });
    await page.emulateMedia({ media: "screen" });
  });

  test("工作包协作区", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages/5");
    await page.waitForTimeout(600);
    await page.screenshot({ path: "screenshots/42-collab.png", fullPage: true });
  });

  test("数据保留", async ({ page }) => {
    await login(page);
    await page.goto("/admin?tab=trash");
    const card = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "数据保留" }) });
    await card.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.screenshot({ path: "screenshots/43-retention.png" });
  });

  test("交付物验收", async ({ page }) => {
    await login(page);
    await page.goto("/deliverables");
    await page.screenshot({ path: "screenshots/13-deliverables.png", fullPage: false });
  });
});
