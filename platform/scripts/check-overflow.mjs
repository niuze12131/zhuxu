/**
 * 横向溢出体检：在多个宽度下检查「表格容器是否超出视口」，并报告每档的 scrollWidth。
 * 用法：node scripts/check-overflow.mjs
 */
import { chromium } from "@playwright/test";

const BASE = process.env.BASE ?? "http://127.0.0.1:3100";
const PAGES = ["/work-packages", "/gantt", "/gantt?scope=delay", "/admin?tab=notify", "/risks", "/vulns", "/reqbug", "/reminders"];
const WIDTHS = [1440, 1280, 1024, 768, 390];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto(`${BASE}/login`);
await page.fill('input[name="email"]', "zhou.wei@zhuxu.cn");
await page.fill('input[name="password"]', "zhuxu@2026");
await page.click('button[type="submit"]');
await page.waitForURL("**/dashboard");

for (const w of WIDTHS) {
  await page.setViewportSize({ width: w, height: 900 });
  for (const path of PAGES) {
    await page.goto(`${BASE}${path}`);
    await page.waitForLoadState("networkidle");
    const r = await page.evaluate(() => ({
      docScroll: document.documentElement.scrollWidth,
      docClient: document.documentElement.clientWidth,
      bodyScroll: document.body.scrollWidth,
    }));
    const overflow = r.docScroll - r.docClient;
    console.log(`${String(w).padStart(4)} ${path.padEnd(16)} docScroll=${r.docScroll} client=${r.docClient} 横向溢出=${overflow > 1 ? overflow + "px ✗" : "无 ✓"}`);
  }
}
await browser.close();
