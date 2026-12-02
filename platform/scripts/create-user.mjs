/**
 * 批量开通账号（正式上线时给同事建号）
 *   node scripts/create-user.mjs --username linshuang --name 林霜 [--admin] [--password 密码]
 * 默认密码取 --password → DEFAULT_PASSWORD → Zhuxu@2026
 * 邮箱缺省为 <username>@<组织域名|zhuxu.cn>
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const argv = process.argv.slice(2);
const arg = (n, d = "") => { const i = argv.indexOf(`--${n}`); return i >= 0 ? (argv[i + 1] ?? d) : d; };
const has = (n) => argv.includes(`--${n}`);

const username = arg("username").trim().toLowerCase();
const name = arg("name").trim();
if (!username || !name) {
  console.error("用法：node scripts/create-user.mjs --username linshuang --name 林霜 [--admin] [--password xxx]");
  process.exit(1);
}

const prisma = new PrismaClient();
const org = await prisma.organization.findUnique({ where: { id: 1 }, select: { domain: true } });
const domain = arg("domain") || org?.domain || "zhuxu.cn";
const email = arg("email") || `${username}@${domain}`;
const password = arg("password") || process.env.DEFAULT_PASSWORD || "Zhuxu@2026";
const isAdmin = has("admin");

const exists = await prisma.user.findFirst({ where: { OR: [{ username }, { email }] }, select: { id: true } });
if (exists) {
  console.error(`账号已存在：${username} / ${email}`);
  await prisma.$disconnect();
  process.exit(1);
}

const user = await prisma.user.create({
  data: { username, name, email, passwordHash: bcrypt.hashSync(password, 10), isAdmin },
  select: { id: true, username: true, email: true, name: true, isAdmin: true },
});
await prisma.userPreference.create({
  data: { userId: user.id, notify: { "assign.site": true, "due.site": true, "comment.site": true, "status.site": true, "weekly.site": true } },
});
await prisma.auditLog.create({ data: { actorId: user.id, action: "create_user", targetType: "user", targetId: user.id, detail: `${username}${isAdmin ? "（管理员）" : ""}` } });

console.log(`已创建：${user.username} / ${user.email} · ${user.name}${user.isAdmin ? " · 平台管理员" : ""}`);
console.log(`初始密码：${password}（首次登录后请修改）`);
await prisma.$disconnect();
