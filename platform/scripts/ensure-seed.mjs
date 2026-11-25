/**
 * 首次启动灌种子：库里没有用户时导入演示数据。
 * 优先用构建期编译好的 prisma/seed.mjs（运行镜像里没有 tsx）；
 * 本地开发可直接跑 tsx 版 seed.ts。
 */
import { PrismaClient } from "@prisma/client";
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();
let users = 0;
try {
  users = await prisma.user.count();
} catch (err) {
  console.error("[ensure-seed] 无法读取数据库:", err.message);
  await prisma.$disconnect();
  process.exit(1);
}
await prisma.$disconnect();

if (users > 0) {
  console.log(`[ensure-seed] 已存在 ${users} 个用户，跳过种子`);
  process.exit(0);
}

const compiled = path.join(process.cwd(), "prisma", "seed.mjs");
const cmd = existsSync(compiled) ? `node ${compiled}` : "npx tsx prisma/seed.ts";
console.log(`[ensure-seed] 空库，导入演示数据（${cmd}）…`);
execSync(cmd, { stdio: "inherit" });
console.log("[ensure-seed] 完成");
