/**
 * 首次启动灌种子：仅当 SEED_DEMO=1 时执行（演示/开发用）。
 * 生产环境不灌任何演示数据，管理员用 scripts/init-production.mjs 创建首个账号。
 */
import { PrismaClient } from "@prisma/client";
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

if (process.env.SEED_DEMO !== "1") {
  console.log("[ensure-seed] 未设置 SEED_DEMO=1，跳过演示数据（生产默认）");
  process.exit(0);
}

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
console.log(`[ensure-seed] 空库且 SEED_DEMO=1，导入演示数据（${cmd}）…`);
execSync(cmd, { stdio: "inherit" });
console.log("[ensure-seed] 完成");
