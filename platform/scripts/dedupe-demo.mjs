/**
 * 清理重复的演示数据（历史 seed 非幂等导致）：
 * - 交付物：同项目同标题只保留最早一条
 * - 基线：同项目同版本只保留最早一条（其余删除，baselineItem 级联）
 * 用法：node scripts/dedupe-demo.mjs
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const dels = await prisma.deliverable.findMany({ orderBy: { id: "asc" }, select: { id: true, projectId: true, title: true } });
const seenDel = new Set();
const dupDel = [];
for (const d of dels) {
  const key = `${d.projectId}:${d.title}`;
  if (seenDel.has(key)) dupDel.push(d.id);
  else seenDel.add(key);
}
if (dupDel.length) await prisma.deliverable.deleteMany({ where: { id: { in: dupDel } } });

const bases = await prisma.projectBaseline.findMany({ orderBy: { id: "asc" }, select: { id: true, projectId: true, version: true } });
const seenBase = new Set();
const dupBase = [];
for (const b of bases) {
  const key = `${b.projectId}:${b.version}`;
  if (seenBase.has(key)) dupBase.push(b.id);
  else seenBase.add(key);
}
if (dupBase.length) await prisma.projectBaseline.deleteMany({ where: { id: { in: dupBase } } });

console.log(`已清理重复交付物 ${dupDel.length} 条、重复基线 ${dupBase.length} 条`);
await prisma.$disconnect();
