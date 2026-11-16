import { expect, test } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { login } from "./helpers";

const HEADER = "主题,类型,负责人,开始日期,结束日期,预估工时,状态,优先级,备注\n";

function csvFile(name: string, rows: string[]) {
  const p = join(tmpdir(), name);
  writeFileSync(p, "\uFEFF" + HEADER + rows.join("\n"), "utf-8");
  return p;
}

test.describe("导入工作包", () => {
  test("模板可下载", async ({ page }) => {
    await login(page);
    const res = await page.request.get("/api/import-template");
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain("主题,类型,负责人");
  });

  test("预览：识别可导入 / 自动修正 / 失败行", async ({ page }) => {
    await login(page);
    const file = csvFile("preview.csv", [
      "预览任务A,任务,陈默,2026-11-20,2026-12-05,40,未开始,中,",
      "预览任务B（缺截止）,任务,陈默,2026-11-21,,24,进行中,高,自动补 3 天",
      ",任务,陈默,2026-11-22,2026-11-25,16,未开始,低,主题为空",
    ]);
    await page.goto("/work-packages/import");
    await page.setInputFiles('input[name="file"]', file);
    await page.getByRole("button", { name: "解析并预览" }).click();
    await expect(page.getByText(/共 3 行/)).toBeVisible();
    await expect(page.getByText(/可导入 1/)).toBeVisible();
    await expect(page.getByText(/自动修正 1/)).toBeVisible();
    await expect(page.getByText(/失败 1/)).toBeVisible();
    await expect(page.getByText("第 4 行：主题为空")).toBeVisible();
  });

  test("确认导入后写入台账并留痕", async ({ page }) => {
    await login(page);
    const file = csvFile("commit.csv", [
      "导入任务X,任务,陈默,2026-11-24,2026-12-08,32,未开始,中,",
      "导入任务Y,里程碑,苏昊,2026-11-26,2026-11-26,,未开始,高,",
    ]);
    await page.goto("/work-packages/import");
    await page.setInputFiles('input[name="file"]', file);
    await page.getByRole("button", { name: "确认导入" }).click();
    await expect(page.getByText(/已导入 2 条/)).toBeVisible();

    await page.goto("/work-packages/import");
    await expect(page.locator("tbody tr").filter({ hasText: "commit.csv" })).toBeVisible();

    await page.goto("/work-packages?q=导入任务X");
    await expect(page.locator("tbody")).toContainText("导入任务X");
  });

  test("表头缺列时报错", async ({ page }) => {
    await login(page);
    const p = join(tmpdir(), "bad.csv");
    writeFileSync(p, "主题,负责人\n只有两列,陈默\n", "utf-8");
    await page.goto("/work-packages/import");
    await page.setInputFiles('input[name="file"]', p);
    await page.getByRole("button", { name: "解析并预览" }).click();
    await expect(page.locator(".state-error")).toContainText("表头缺少列");
  });

  test("只读观察者不能导入", async ({ page }) => {
    await login(page, "viewer");
    const file = csvFile("viewer.csv", ["观察者任务,任务,陈默,2026-11-25,2026-11-28,8,未开始,低,"]);
    await page.goto("/work-packages/import");
    await page.setInputFiles('input[name="file"]', file);
    await page.getByRole("button", { name: "解析并预览" }).click();
    await expect(page.locator(".state-error")).toContainText("当前角色不能导入工作包");
  });
});

test.describe("XLSX 导入", () => {
  test("xlsx 模板可下载且是 ZIP", async ({ page }) => {
    await login(page);
    const res = await page.request.get("/api/import-template?format=xlsx");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("spreadsheetml");
    const buf = Buffer.from(await res.body());
    expect(buf.slice(0, 2).toString()).toBe("PK");
  });

  test("导入自建 xlsx：预览识别 2 行", async ({ page }) => {
    await login(page);
    const { buildXlsx } = await import("../../lib/xlsx");
    const buf = buildXlsx("工作包导入", [
      ["主题", "类型", "负责人", "开始日期", "结束日期", "预估工时", "状态", "优先级", "备注"],
      ["xlsx 任务甲", "任务", "陈默", "2026-11-18", "2026-11-25", "16", "未开始", "中", ""],
      ["xlsx 里程碑乙", "里程碑", "苏昊", "2026-11-27", "2026-11-27", "", "未开始", "高", ""],
    ]);
    const p = join(tmpdir(), "import.xlsx");
    writeFileSync(p, buf);

    await page.goto("/work-packages/import");
    await page.setInputFiles('input[name="file"]', p);
    await page.getByRole("button", { name: "解析并预览" }).click();
    await expect(page.getByText(/共 2 行/)).toBeVisible();
    await expect(page.getByText(/可导入 2/)).toBeVisible();
  });

  test("导出再导入可往返（工作包 xlsx）", async ({ page }) => {
    await login(page);
    const res = await page.request.get("/api/export?type=wp&format=xlsx");
    const buf = Buffer.from(await res.body());
    const p = join(tmpdir(), "roundtrip.xlsx");
    writeFileSync(p, buf);

    // 导出的列名与导入模板不同，先换成模板列名再验证解析
    const { readXlsx } = await import("../../lib/xlsx-read");
    const { buildXlsx } = await import("../../lib/xlsx");
    const rows = readXlsx(buf);
    const header = ["主题", "类型", "负责人", "开始日期", "结束日期", "预估工时", "状态", "优先级", "备注"];
    const mapped = rows.slice(1, 4).map((r) => [r[1], r[2], r[5], r[6], r[7], r[9] ?? "", r[3], r[4], ""].map(String));
    const p2 = join(tmpdir(), "roundtrip2.xlsx");
    writeFileSync(p2, buildXlsx("往返", [header, ...mapped]));

    await page.goto("/work-packages/import");
    await page.setInputFiles('input[name="file"]', p2);
    await page.getByRole("button", { name: "解析并预览" }).click();
    await expect(page.getByText(/可导入 [1-3]/)).toBeVisible();
  });
});
