/**
 * SQLite 热备份：用 VACUUM INTO 生成一致性快照（WAL 模式下比 cp 安全）
 *   node scripts/backup.mjs [备份目录] [保留天数]
 */
import { PrismaClient } from "@prisma/client";
import { mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();
const outDir = process.argv[2] ?? path.join(process.cwd(), "backups");
const keepDays = Number(process.argv[3] ?? process.env.BACKUP_KEEP_DAYS ?? 14);
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 16);
const target = path.join(outDir, `zhuxu-${stamp}.sqlite`);

mkdirSync(outDir, { recursive: true });
await prisma.$executeRawUnsafe(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
await prisma.$disconnect();

let removed = 0;
const cutoff = Date.now() - keepDays * 86400000;
for (const f of readdirSync(outDir)) {
  if (!f.startsWith("zhuxu-") || !f.endsWith(".sqlite")) continue;
  const p = path.join(outDir, f);
  if (statSync(p).mtimeMs < cutoff) { unlinkSync(p); removed++; }
}

console.log(JSON.stringify({ backup: target, size: statSync(target).size, removed, keepDays }));
