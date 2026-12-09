import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3200);
// 本地用绝对路径，CI 用工作目录推导，避免写死机器相关路径
const TEST_DB = process.env.TEST_DB_URL ?? `file:${path.join(process.cwd(), "data", "test.sqlite")}`;
// 优先 CHROME_PATH → 系统 Chrome → Playwright 自带 Chromium
const CHROME = process.env.CHROME_PATH ?? (existsSync("/usr/local/bin/google-chrome") ? "/usr/local/bin/google-chrome" : undefined);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: false,
  workers: 1,
  // 受限容器（pids/内存紧张）里 Chromium 偶发崩溃，重试一次；CI 上重试两次
  retries: process.env.CI ? 2 : 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    downloadsPath: "test-results/downloads",
    trace: "off",
    screenshot: "only-on-failure",
    launchOptions: {
      ...(CHROME ? { executablePath: CHROME } : {}),
      // pids 受限的容器里 Chromium 线程过多会启动失败，关掉不必要的进程
      args: [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--disable-software-rasterizer",
        "--disable-extensions",
        // 本机容器 pids.max=512，Chromium 多进程会把线程数顶到上限导致 Target crashed；
        // 测试场景简单，用单进程换取稳定（CI 若资源充足可去掉）
        ...(process.env.E2E_SINGLE_PROCESS === "1" ? ["--single-process"] : []),
      ],
    },
  },
  projects: [
    {
      name: "chrome",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    // 顺序重要：先清库 → 建表 → 种子 → 起服务（Playwright 先起 webServer 再跑 globalSetup，故库准备必须在这里）
    command: `node scripts/ensure-build.mjs && rm -f data/test.sqlite && npx prisma db push --skip-generate --accept-data-loss && npx tsx prisma/seed.ts && npx next start -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: { DATABASE_URL: TEST_DB },
  },
});
