/**
 * 一次性回填：把现有项目里的经理设为全局 pm，其余 member。
 *   node scripts/backfill-global-role.mjs
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const pms = await prisma.projectMember.findMany({ where: { role: { code: "pm" } }, select: { userId: true } });
const pmIds = [...new Set(pms.map((m) => m.userId))];

for (const id of pmIds) {
  await prisma.user.update({ where: { id }, data: { globalRole: "pm" } });
}
console.log(`已设为全局项目经理：${pmIds.length} 人`);
console.log(`其余账号保持 member`);
await prisma.$disconnect();
