import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

const PASSWORD = "zhuxu@2026";

async function loginEmail(page: Page, email: string) {
  await page.goto("/login");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard");
}

async function createWp(page: Page, subject: string, assigneeLabel?: string) {
  await page.goto("/work-packages/new");
  await page.waitForLoadState("networkidle");
  await page.fill('input[name="subject"]', subject);
  if (assigneeLabel) await page.locator('select[name="assigneeId"]').selectOption({ label: assigneeLabel });
  await page.getByRole("button", { name: "创建工作包", exact: true }).click();
  await page.waitForURL(/\/work-packages\/\d+\?created=1/, { timeout: 10_000 });
  return Number(page.url().match(/work-packages\/(\d+)/)?.[1]);
}

async function deleteWp(page: Page, id: number) {
  await page.goto(`/work-packages/${id}`);
  await page.locator(".page-actions").getByRole("button", { name: "删除", exact: true }).click();
  await page.getByRole("button", { name: "确认删除" }).click();
  await page.waitForURL(/deleted=/, { timeout: 10_000 });
}

async function openBell(page: Page) {
  await page.goto("/dashboard");
  await page.locator(".topbar-right button[title='通知']").click();
  await expect(page.locator(".notify-panel")).toBeVisible();
}

test.describe("工作包通知链路", () => {
  test("指派、状态变化、进展备注与 @ 都会通知到正确的人；关注者收到变更", async ({ page, browser }) => {
    const subject = `E2E 通知链路 ${Date.now()}`;
    await login(page);
    const id = await createWp(page, subject, "周维");

    // 林岚关注该工作包（此时她不是负责人）
    const memberCtx = await browser.newContext();
    const member = await memberCtx.newPage();
    await login(member, "member");
    await member.goto(`/work-packages/${id}`);
    await member.getByRole("button", { name: "关注", exact: true }).click();
    await expect(member.getByRole("button", { name: "已关注" })).toBeVisible();

    // 周维改状态 → 关注者林岚收到「状态」通知（周维是负责人/操作者，自己不收）
    await page.goto(`/work-packages/${id}`);
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="status"][value="in_progress"]').check();
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("工作包已保存", { timeout: 5_000 });

    await openBell(member);
    await member.locator(".np-kinds").getByRole("tab", { name: "状态" }).click();
    await expect(member.locator(".notify-panel")).toContainText(subject, { timeout: 8_000 });
    await expect(member.locator(".notify-item").filter({ hasText: subject })).toHaveCount(1);

    // 周维把负责人改为林岚 → 林岚收到「指派」通知
    await page.goto(`/work-packages/${id}`);
    await page.waitForLoadState("networkidle");
    await page.locator('select[name="assigneeId"]').selectOption({ label: "林岚" });
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await expect(page.locator(".flash-toast")).toContainText("工作包已保存", { timeout: 5_000 });

    await openBell(member);
    await member.locator(".np-kinds").getByRole("tab", { name: "指派" }).click();
    await expect(member.locator(".notify-panel")).toContainText(subject, { timeout: 8_000 });
    await expect(member.locator(".notify-item").filter({ hasText: subject })).toHaveCount(1);

    // 周维添加进展备注并 @ 陈默 → 林岚（关注者/负责人）与陈默（被 @ 的成员）收到备注通知
    await page.goto(`/work-packages/${id}`);
    await page.waitForLoadState("networkidle");
    await page.fill('textarea[name="body"]', `@林岚 @陈默 请确认 ${subject}`);
    await page.getByRole("button", { name: "添加备注" }).click();
    await expect(page.getByText(`请确认 ${subject}`)).toBeVisible({ timeout: 8_000 });

    await openBell(member);
    await member.locator(".np-kinds").getByRole("tab", { name: "备注" }).click();
    await expect(member.locator(".notify-panel")).toContainText(subject, { timeout: 8_000 });
    await expect(member.locator(".notify-item").filter({ hasText: subject })).toHaveCount(1);
    const memberCommentTab = member.locator(".np-kinds").getByRole("tab", { name: "评论" });
    await memberCommentTab.click();
    await expect(memberCommentTab).toHaveAttribute("aria-selected", "true");
    await expect(member.locator(".notify-panel")).not.toContainText(subject, { timeout: 8_000 });

    const otherCtx = await browser.newContext();
    const other = await otherCtx.newPage();
    await loginEmail(other, "chen.mo@zhuxu.cn");
    await openBell(other);
    await other.locator(".np-kinds").getByRole("tab", { name: "备注" }).click();
    await expect(other.locator(".notify-panel")).toContainText(subject, { timeout: 8_000 });
    await expect(other.locator(".notify-item").filter({ hasText: subject })).toHaveCount(1);
    const otherCommentTab = other.locator(".np-kinds").getByRole("tab", { name: "评论" });
    await otherCommentTab.click();
    await expect(otherCommentTab).toHaveAttribute("aria-selected", "true");
    await expect(other.locator(".notify-panel")).not.toContainText(subject, { timeout: 8_000 });

    await deleteWp(page, id);
    await memberCtx.close();
    await otherCtx.close();
  });
});
