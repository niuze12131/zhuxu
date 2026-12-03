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

/** 打开页面并等待水合完成（避免点击落在原生提交上） */
export async function gotoReady(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

/** 在表单页提交；若首次点击因未水合被原生提交吞掉，则再点一次 */
export async function submitForm(page: Page, name: string | RegExp) {
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name, exact: typeof name === "string" }).click();
  await page.waitForTimeout(250);
  const stillForm = /\/(new|edit)$/.test(new URL(page.url()).pathname);
  if (stillForm) {
    await page.getByRole("button", { name, exact: typeof name === "string" }).click();
  }
}
