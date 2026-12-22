import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("XLSX 导出", () => {
  test("工作包导出 xlsx（ZIP 魔数 + 类型）", async ({ page }) => {
    await login(page);
    const res = await page.request.get("/api/export?type=wp&format=xlsx");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("spreadsheetml");
    const buf = Buffer.from(await res.body());
    expect(buf.slice(0, 2).toString()).toBe("PK");
    expect(buf.length).toBeGreaterThan(1000);
  });

  test("漏洞导出 xlsx 可用", async ({ page }) => {
    await login(page);
    const res = await page.request.get("/api/export?type=vuln&format=xlsx");
    expect(res.status()).toBe(200);
    const buf = Buffer.from(await res.body());
    expect(buf.slice(0, 2).toString()).toBe("PK");
  });
});

test.describe("通知发件箱", () => {
  test("关闭漏洞后产生站内通知与发件箱记录；未配置通道时保持待投递", async ({ page }) => {
    await login(page);
    // 关闭一条未关闭漏洞（VUL-03）
    await page.goto("/vulns/2");
    await page.fill('textarea[name="retestResult"]', "已复测，弱口令已强制重置并启用双因子");
    await page.getByRole("button", { name: "确认关闭" }).click();
    await page.waitForTimeout(1200);

    await page.goto("/admin?tab=notify");
    const outboxCard = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "通知发件箱" }) });
    await expect(outboxCard).toBeVisible();
    await expect(outboxCard.locator("tbody")).toContainText("VUL-03");

    const res = await page.request.post("/api/outbox/dispatch");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.live).toBe(false);
    expect(body.processed).toBe(0);

    await page.reload();
    const card = page.locator(".card").filter({ has: page.locator(".card-title", { hasText: "通知发件箱" }) });
    await expect(card).toContainText("未配置通道");
    await expect(card.locator("tbody")).toContainText("待投递");
    await expect(card).not.toContainText("模拟");
  });

  test("非管理员不能触发投递", async ({ page }) => {
    await login(page, "member");
    const res = await page.request.post("/api/outbox/dispatch");
    expect(res.status()).toBe(401);
  });
});
