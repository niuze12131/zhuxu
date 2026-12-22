import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

async function openCommentBell(page: Page) {
  await page.goto("/dashboard");
  await page.locator(".topbar-right button[title='通知']").click();
  await expect(page.locator(".notify-panel")).toBeVisible();
  await page.locator(".np-kinds").getByRole("tab", { name: "评论" }).click();
}

test.describe("讨论区通知", () => {
  test("发帖 @ 成员会通知对方，回复楼主会通知楼主；自己 @ 自己不通知", async ({ page, browser }) => {
    const title = `E2E 讨论通知 ${Date.now()}`;
    await login(page);
    await page.goto("/forum/new");
    await page.fill('input[name="title"]', title);
    await page.fill('textarea[name="body"]', "@林岚 @周维 请看一下这个通知链路");
    await page.getByRole("button", { name: "发布帖子" }).click();
    await page.waitForURL(/\/forum\/\d+/, { timeout: 10_000 });
    const threadUrl = page.url();

    // 周维是操作者：自己 @ 自己不应收到通知
    await openCommentBell(page);
    await expect(page.locator(".notify-panel")).not.toContainText(title, { timeout: 8_000 });

    // 林岚被 @：收到评论通知
    const memberCtx = await browser.newContext();
    const member = await memberCtx.newPage();
    await login(member, "member");
    await openCommentBell(member);
    await expect(member.locator(".notify-panel")).toContainText(title, { timeout: 8_000 });
    await expect(member.locator(".notify-panel")).toContainText("提到了你");

    // 林岚回复（不 @ 周维）→ 楼主周维收到回复通知
    await member.goto(threadUrl);
    await member.fill('textarea[name="body"]', "收到，我来处理。");
    await member.getByRole("button", { name: "发布回复" }).click();
    await expect(member.getByText("收到，我来处理。")).toBeVisible({ timeout: 8_000 });

    await openCommentBell(page);
    await expect(page.locator(".notify-panel")).toContainText(title, { timeout: 8_000 });
    await expect(page.locator(".notify-panel")).toContainText("回复了你的帖子");

    // 林岚回复并 @ 周维 → 楼主收到提及通知，且不重复
    await member.fill('textarea[name="body"]', "@周维 已处理，请确认。");
    await member.getByRole("button", { name: "发布回复" }).click();
    await expect(member.getByText("已处理，请确认。")).toBeVisible({ timeout: 8_000 });

    await openCommentBell(page);
    await expect(page.locator(".notify-panel")).toContainText(title, { timeout: 8_000 });
    await expect(page.locator(".notify-panel")).toContainText("提到了你");
    await expect(page.locator(".notify-item").filter({ hasText: title })).toHaveCount(2);

    await memberCtx.close();
  });
});
