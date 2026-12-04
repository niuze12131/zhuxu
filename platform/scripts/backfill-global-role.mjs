/**
 * 一次性回填：把现有项目里的经理设为全局 pm，其余 member。
 *   node scripts/backfill-global-role.mjs
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const members = await prisma.projectMember.findMany({ select: { userId: true, role: { select: { code: true } } } });

const byUser = new Map();
for (const m of members) {
  const set = byUser.get(m.userId) ?? new Set();
  set.add(m.role.code);
  byUser.set(m.userId, set);
}

let pm = 0, viewer = 0, member = 0;
for (const [userId, roles] of byUser) {
  const globalRole = roles.has("pm") ? "pm" : roles.has("member") ? "member" : "viewer";
  await prisma.user.update({ where: { id: userId }, data: { globalRole } });
  if (globalRole === "pm") pm++;
  else if (globalRole === "viewer") viewer++;
  else member++;
}
console.log(`已回填：项目经理 ${pm} 人 / 成员 ${member} 人 / 只读观察者 ${viewer} 人`);
console.log("没有项目归属的账号保持默认 member");
await prisma.$disconnect();
