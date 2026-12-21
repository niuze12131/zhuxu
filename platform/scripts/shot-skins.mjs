/**
 * 多皮肤截图：逐个切换 UserPreference.skin/pxtheme，抓工作包列表首屏，跑完恢复原值。
 * 用法：node scripts/shot-skins.mjs   （需先起 next start -p 3100，且 DATABASE_URL 指向开发库）
 */
import { chromium } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3100";
const OUT = process.env.OUT ?? "screenshots/review/skins";
const EMAIL = "zhou.wei@zhuxu.cn";

const COMBOS = [
  ["default", ""],
  ["neon", ""],
  ["candy", ""],
  ["pop", ""],
  ["hud", ""],
  ["noel", ""],
  ["pixel", "matrix"],
  ["pixel", "famicom"],
  ["pixel", "paper"],
  ["pixel", "snes"],
];

mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL ?? "file:/workspace/项目管理/platform/data/zhuxu.sqlite" } },
});

const user = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL }, select: { id: true } });
const before = await prisma.userPreference.findUnique({ where: { userId: user.id } });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(`${BASE}/login`);
await page.fill('input[name="email"]', EMAIL);
await page.fill('input[name="password"]', "zhuxu@2026");
await page.click('button[type="submit"]');
await page.waitForURL("**/dashboard");

for (const [skin, pxtheme] of COMBOS) {
  await prisma.userPreference.update({
    where: { userId: user.id },
    data: { skin, pxtheme, skinCustomized: true },
  });
  await page.goto(`${BASE}/work-packages`);
  await page.waitForLoadState("networkidle");
  const name = pxtheme ? `${skin}-${pxtheme}` : skin;
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log("shot", name);
}

// 恢复原偏好
if (before) {
  await prisma.userPreference.update({
    where: { userId: user.id },
    data: { skin: before.skin, pxtheme: before.pxtheme, skinCustomized: before.skinCustomized },
  });
  console.log("restored", before.skin, before.pxtheme);
}

await browser.close();
await prisma.$disconnect();
