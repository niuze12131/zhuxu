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
