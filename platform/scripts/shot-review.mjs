/**
 * 本地 UI 评审截图：登录后按路由抓 1440×900 首屏 + 整页。
 * 用法：node scripts/shot-review.mjs   （需先起 next start -p 3100）
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3100";
const OUT = process.env.OUT ?? "screenshots/review";
const PAGES = [
  ["work-packages", "/work-packages"],
  ["gantt", "/gantt"],
  ["risks", "/risks"],
  ["vulns", "/vulns"],
  ["reqbug", "/reqbug"],
];

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(`${BASE}/login`);
await page.fill('input[name="email"]', "zhou.wei@zhuxu.cn");
await page.fill('input[name="password"]', "zhuxu@2026");
await page.click('button[type="submit"]');
await page.waitForURL("**/dashboard");

for (const [name, path] of PAGES) {
  await page.goto(`${BASE}${path}`);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${OUT}/${name}-fold.png` });
  await page.screenshot({ path: `${OUT}/${name}-full.png`, fullPage: true });
  console.log("shot", name);
}

await browser.close();
