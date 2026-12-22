import type { Page } from "@playwright/test";

export const USERS = {
  pm: { email: "zhou.wei@zhuxu.cn", name: "周维" },
  member: { email: "lin.lan@zhuxu.cn", name: "林岚" },
  viewer: { email: "zhao.yiming@zhuxu.cn", name: "赵一鸣" },
} as const;

export const PASSWORD = "zhuxu@2026";

export async function login(page: Page, who: keyof typeof USERS = "pm") {
  await page.goto("/login");
  await page.fill('input[name="email"]', USERS[who].email);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard");
}

/** 在表单页提交；若首次点击因未水合被原生提交吞掉，则再点一次 */
export async function submitForm(page: Page, name: string | RegExp) {
  await page.waitForLoadState("networkidle");
  const button = page.getByRole("button", { name, exact: typeof name === "string" });
  await button.click();
  await page.waitForTimeout(250);
  const stillForm = /\/(new|edit)$/.test(new URL(page.url()).pathname);
  if (stillForm) {
    // 首次点击可能被水合吞掉，也可能已经进入提交中（按钮变为“创建中…”/禁用）。
    // 只有按钮仍可点击时才重试；提交中则等待跳转，避免等一个已经改名的按钮直到超时。
    if (await button.isVisible().catch(() => false) && await button.isEnabled().catch(() => false)) {
      await button.click();
    } else {
      await page.waitForTimeout(1500);
    }
  }
}
