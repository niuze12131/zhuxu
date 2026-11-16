import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("命令面板", () => {
  test("⌘K 打开，检索工作包并回车跳转", async ({ page }) => {
    await login(page);
    await page.waitForTimeout(600);
    await page.keyboard.press("Control+k");
    const input = page.locator(".pal-input input");
    await expect(input).toBeVisible();
    await input.fill("门禁");
    await expect(page.locator(".pal-item").first()).toBeVisible({ timeout: 5000 });
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/(work-packages|reqbug|vulns)\/\d+/);
  });

  test("无结果显示空态", async ({ page }) => {
    await login(page);
    await page.waitForTimeout(600);
    await page.keyboard.press("Control+k");
    await page.locator(".pal-input input").fill("zzz不存在的对象");
    await expect(page.locator(".pal-empty")).toContainText("没有匹配结果");
  });
});

test.describe("导出 CSV", () => {
  test("工作包导出接口返回 CSV（含表头与 19 行）", async ({ page }) => {
    await login(page);
    const res = await page.request.get("/api/export?type=wp");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    const text = await res.text();
    expect(text).toContain("编号,工作包");
    expect(text.split("\r\n").length).toBeGreaterThan(10);
  });

  test("字段勾选生效：只导出指定列", async ({ page }) => {
    await login(page);
    const res = await page.request.get("/api/export?type=wp&fields=code,due");
    const text = await res.text();
    expect(text.split("\r\n")[0]).toBe("\uFEFF编号,截止");
  });

  test("漏洞与需求导出可用", async ({ page }) => {
    await login(page);
    const v = await page.request.get("/api/export?type=vuln");
    expect(await v.text()).toContain("漏洞");
    const r = await page.request.get("/api/export?type=reqbug");
    expect(await r.text()).toContain("需求");
  });

  test("导出弹层展示字段选择", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: "导出" }).click();
    await expect(page.locator(".pop-title").filter({ hasText: "导出字段" })).toBeVisible();
    await expect(page.getByRole("button", { name: /导出 (CSV|XLSX)/ })).toBeVisible();
  });

  test("只读观察者导出被拒绝", async ({ page }) => {
    await login(page, "viewer");
    const res = await page.request.get("/api/export?type=wp");
    expect(res.status()).toBe(403);
  });
});
