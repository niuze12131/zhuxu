/**
 * 一键重置演示数据：删库 → 建表 → 灌种子
 *   npm run demo:reset
 * 会同时清掉 data/uploads 下的附件（避免元数据与文件不一致）
 */
import { execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const dbUrl = process.env.DATABASE_URL ?? `file:${path.join(root, "data", "zhuxu.sqlite")}`;
const dbFile = dbUrl.replace(/^file:/, "");
const env = { ...process.env, DATABASE_URL: dbUrl };

console.log(`[demo:reset] 目标库 ${dbFile}`);

for (const f of [dbFile, `${dbFile}-wal`, `${dbFile}-shm`]) {
  if (existsSync(f)) rmSync(f);
}
const uploads = path.join(root, "data", "uploads");
if (existsSync(uploads)) rmSync(uploads, { recursive: true, force: true });

console.log("[demo:reset] 建表…");
execSync("npx prisma db push --skip-generate --accept-data-loss", { stdio: "inherit", env });
console.log("[demo:reset] 灌种子…");
execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
console.log("[demo:reset] 完成：6 用户 / 8 项目 / 19 工作包 / 台账全量");
