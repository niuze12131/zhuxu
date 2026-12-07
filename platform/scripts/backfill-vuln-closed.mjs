/**
 * 回填漏洞关闭时间：已关闭/风险接受但 closedAt 为空的记录，
 * 用 dueAt（没有则 createdAt）近似，页面会标注历史数据为估算。
 * 用法：DATABASE_URL=... node scripts/backfill-vuln-closed.mjs
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const rows = await prisma.vulnRecord.findMany({
  where: { status: { in: ["closed", "accepted"] }, closedAt: null },
  select: { id: true, dueAt: true, createdAt: true },
});

for (const r of rows) {
  await prisma.vulnRecord.update({ where: { id: r.id }, data: { closedAt: r.dueAt ?? r.createdAt } });
}

console.log(`已回填 ${rows.length} 条漏洞的关闭时间（近似值）`);
await prisma.$disconnect();
