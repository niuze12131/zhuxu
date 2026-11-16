/**
 * 首次启动自动灌种子：库里没有用户时执行 prisma/seed.ts
 * 已有人数据则跳过，避免覆盖演示/生产数据。
 */
import { PrismaClient } from "@prisma/client";
import { execSync } from "node:child_process";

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

console.log("[ensure-seed] 空库，导入演示数据…");
execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
console.log("[ensure-seed] 完成");
