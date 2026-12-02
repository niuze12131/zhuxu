/**
 * 生产初始化：清空演示/测试数据，只保留一个管理员账号。
 *
 *   node scripts/init-production.mjs --email liuzeman --name 刘泽曼 --yes
 *   node scripts/init-production.mjs --email liuzeman --name 刘泽曼 --password 'Xxx@2026' --yes
 *
 * 保留：组织信息、角色、工作包类型/状态/优先级、讨论区分类（结构数据）
 * 清空：项目、工作包、台账、交付物、文档与附件、会议、讨论帖、通知、审计、会话、
 *       邀请/重置令牌、草稿、保存视图、导入任务、发件箱、提醒忽略
 * 若数据库已存在，先自动 VACUUM INTO 备份到 backups/init-<时间>.sqlite
 */
import { PrismaClient } from "@prisma/client";
import { execSync } from "node:child_process";
import { mkdirSync, existsSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

const argv = process.argv.slice(2);
const arg = (name, fallback = "") => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? (argv[i + 1] ?? fallback) : fallback;
};
const has = (name) => argv.includes(`--${name}`);

const usernameArg = arg("username", arg("email", "liuzeman")).toLowerCase();
let email = arg("email", "liuzeman");
if (!email.includes("@")) {
  // 允许只给用户名：自动补组织域名（--domain 优先，其次 Organization.domain，最后 zhuxu.cn）
  const { PrismaClient: PC } = await import("@prisma/client");
  const probeOrg = new PC();
  let domain = arg("domain");
  if (!domain) {
    try {
      const org = await probeOrg.organization.findUnique({ where: { id: 1 }, select: { domain: true } });
      domain = org?.domain ?? "";
    } catch { /* 忽略 */ }
    await probeOrg.$disconnect();
  }
  email = `${email}@${domain || "zhuxu.cn"}`;
}
const name = arg("name", "刘泽曼");
const yes = has("yes");
const password = arg("password") || process.env.DEFAULT_PASSWORD || "Zhuxu@2026";

if (!yes) {
  console.error("⚠️  这会删除所有项目与用户数据。确认后加 --yes 再执行。");
  process.exit(1);
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error(`邮箱格式不对：${email}（可用 --domain 指定域名）`);
  process.exit(1);
}

const dbUrl = process.env.DATABASE_URL ?? "";
const dbFile = dbUrl.replace(/^file:/, "");
const backups = path.join(process.cwd(), "backups");
mkdirSync(backups, { recursive: true });

// 1) 先备份
if (dbFile && existsSync(dbFile)) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 16);
  const target = path.join(backups, `init-${stamp}.sqlite`);
  const probe = new PrismaClient();
  try {
    await probe.$executeRawUnsafe(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
    console.log(`[init] 已备份：${target}（${Math.round(statSync(target).size / 1024)} KB）`);
  } catch (err) {
    console.error("[init] 备份失败，已中止：", err.message);
    process.exit(1);
  } finally {
    await probe.$disconnect();
  }
}

const prisma = new PrismaClient();

// 2) 清空业务数据（顺序遵循外键）
const tables = [
  "ReminderAck", "SavedView", "Draft", "ImportJob", "Outbox", "Notification",
  "PasswordResetToken", "InvitationToken", "UserSession", "AuditLog", "Activity",
  "Watch", "Watcher", "Comment", "ForumPost", "ForumThread",
  "Decision", "MeetingItem", "Meeting", "Attachment", "Document",
  "AcceptanceRecord", "Deliverable", "VulnRecord", "ReqBugRecord", "RiskDetail",
  "WpRelation", "BaselineItem", "ProjectBaseline", "WorkPackage",
  "ProjectMember", "Project", "UserPreference", "User",
];

for (const table of tables) {
  try {
    const res = await prisma.$executeRawUnsafe(`DELETE FROM "${table}"`);
    if (res) console.log(`[init] 清空 ${table}: ${res} 行`);
  } catch {
    // 表可能不存在（不同版本 schema），忽略
  }
}

// 3) 建管理员（同时写入登录用户名，便于直接输 liuzeman）
const rawPassword = password || randomBytes(9).toString("base64url").replace(/[-_]/g, "x");
const passwordHash = bcrypt.hashSync(rawPassword, 10);

const admin = await prisma.user.create({
  data: { name, email, username: usernameArg, passwordHash, isAdmin: true },
  select: { id: true, email: true, name: true, username: true },
});
await prisma.userPreference.create({
  data: { userId: admin.id, notify: { "assign.site": true, "due.site": true, "comment.site": true, "status.site": true, "weekly.site": true } },
});
await prisma.auditLog.create({
  data: { actorId: admin.id, action: "init_production", targetType: "system", detail: `初始化生产环境：${email}` },
});

// 4) 汇总
const [projects, users, wps] = await Promise.all([
  prisma.project.count(),
  prisma.user.count(),
  prisma.workPackage.count(),
]);
console.log("\n================ 初始化完成 ================");
console.log(`登录名：${admin.username ?? "（仅邮箱）"}  或  ${admin.email}`);
console.log(`密码：${rawPassword}`);
console.log(`权限：平台管理员（isAdmin=true）；新建项目后自动成为该项目 PM`);
console.log(`当前：项目 ${projects} 个 / 用户 ${users} 个 / 工作包 ${wps} 条`);
console.log("登录后请先到「我的账户」修改密码。");
console.log("===========================================\n");

await prisma.$disconnect();
