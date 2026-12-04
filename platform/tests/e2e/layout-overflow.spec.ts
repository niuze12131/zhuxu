import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const FORM_PAGES = [
  "/work-packages/new",
  "/portfolio/new",
  "/risks/new",
  "/vulns/new",
  "/reqbug/new",
  "/deliverables/new",
  "/docs/new",
  "/meetings/new",
  "/overview/edit",
];

test.describe("表单页不溢出", () => {
  for (const width of [1280, 1920]) {
    test(`${width}px 下表单页无横向溢出且表单不超出卡片`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await login(page);
      for (const url of FORM_PAGES) {
        await page.goto(url);
        await page.waitForTimeout(200);
        const r = await page.evaluate(() => {
          const doc = document.documentElement;
          const card = document.querySelector(".card.form-page") ?? document.querySelector(".card");
          const form = card?.querySelector("form");
          return {
            overflow: doc.scrollWidth - doc.clientWidth,
            cardW: Math.round(card?.getBoundingClientRect().width ?? 0),
            formW: Math.round(form?.getBoundingClientRect().width ?? 0),
          };
        });
        expect(r.overflow, `${url} 出现横向滚动`).toBeLessThanOrEqual(1);
        if (r.formW) expect(r.formW, `${url} 表单超出卡片`).toBeLessThanOrEqual(r.cardW);
      }
    });
  }
});
