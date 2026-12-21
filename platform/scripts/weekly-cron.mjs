/**
 * 定时任务（scheduler）：
 *   1. 周报定时生成：每分钟检查组织配置（东八区），命中则给所有未归档项目生成周报快照。
 *   2. 到期/逾期/即将到期站内通知：每天 08:00 后生成一次按用户汇总的摘要。
 * 幂等：同一项目同一周区间只生成一份周报；同一用户同一自然日只生成一条到期摘要。
 * 用法：node scripts/weekly-cron.mjs（容器里由 docker-compose 的 scheduler 服务常驻）
 */
import { PrismaClient } from "@prisma/client";
import { pathToFileURL } from "node:url";

const DAY = 86400000;

/** 东八区自然周起点（周一 00:00） */
export function cnWeekStart(now = new Date()) {
  const cn = new Date(now.getTime() + 8 * 3600_000);
  const dow = cn.getUTCDay() === 0 ? 7 : cn.getUTCDay();
  const startUtc = Date.UTC(cn.getUTCFullYear(), cn.getUTCMonth(), cn.getUTCDate()) - (dow - 1) * DAY - 8 * 3600_000;
  return new Date(startUtc);
}

export function shouldRun(now, cfg) {
  if (!cfg.enabled) return false;
  const cn = new Date(now.getTime() + 8 * 3600_000);
  const jsDay = cn.getUTCDay() === 0 ? 7 : cn.getUTCDay();
  if (jsDay !== cfg.weekday) return false;
  const hhmm = `${String(cn.getUTCHours()).padStart(2, "0")}:${String(cn.getUTCMinutes()).padStart(2, "0")}`;
  return hhmm === cfg.time;
}

function fmt(d) {
  const cn = new Date(d.getTime() + 8 * 3600_000);
  return `${String(cn.getUTCMonth() + 1).padStart(2, "0")}-${String(cn.getUTCDate()).padStart(2, "0")}`;
}

async function buildWeeklyReport(prisma, projectId, now = new Date()) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true, code: true },
  });
  if (!project) return null;

  const weekStart = cnWeekStart(now);
  const weekEnd = new Date(weekStart.getTime() + 7 * DAY);
  const nextWeekEnd = new Date(weekEnd.getTime() + 7 * DAY);

  const [total, done, overdue, doneThisWeek, dueNextWeek, blocked, risks, baseline, currentWps] = await Promise.all([
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "done" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { lt: now }, status: { code: { not: "done" } } } }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "done" }, completedAt: { gte: weekStart, lt: weekEnd } },
      select: { code: true, subject: true }, take: 10,
    }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { gte: weekEnd, lt: nextWeekEnd }, status: { code: { not: "done" } } },
      orderBy: { dueDate: "asc" }, take: 10,
      select: { code: true, subject: true, dueDate: true },
    }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "blocked" } },
      select: { code: true, subject: true },
    }),
    prisma.riskDetail.findMany({
      where: { wp: { projectId, deletedAt: null }, status: { notIn: ["closed", "mitigated"] } },
      orderBy: { dueDate: "asc" }, take: 5,
      select: { wp: { select: { subject: true } } },
    }),
    prisma.baselineItem.findMany({ where: { baseline: { projectId, isCurrent: true } }, select: { wpId: true, dueDate: true } }),
    prisma.workPackage.findMany({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" } }, select: { id: true, code: true, subject: true, dueDate: true } }),
  ]);

  const baselineMap = new Map(baseline.map((b) => [b.wpId, b.dueDate]));
  const deviations = currentWps
    .filter((w) => baselineMap.has(w.id))
    .map((w) => ({ code: w.code, days: Math.round((w.dueDate.getTime() - baselineMap.get(w.id).getTime()) / DAY) }))
    .filter((d) => d.days !== 0)
    .sort((a, b) => b.days - a.days)
    .slice(0, 5);

  const title = `项目周报 ${fmt(weekStart)} — ${fmt(new Date(weekEnd.getTime() - DAY))}`;
  const body = [
    `项目：${project.name}（${project.code}）`,
    `完成率：${total ? Math.round((done / total) * 100) : 0}%（${done}/${total}），逾期 ${overdue} 条`,
    `本周完成：${doneThisWeek.map((x) => `${x.code} ${x.subject}`).join("；") || "无"}`,
    `下周计划：${dueNextWeek.map((x) => `${x.code} ${x.subject}（${fmt(x.dueDate)}）`).join("；") || "无"}`,
    `风险：${risks.map((r) => r.wp.subject).join("；") || "无"}`,
    `需支持：${blocked.map((x) => `${x.code} ${x.subject}`).join("；") || "无"}`,
    `偏差：${deviations.map((d) => `${d.code} ${d.days > 0 ? "+" : ""}${d.days} 天`).join("；") || "无"}`,
  ].join("\n");

  return { title, body };
}

/** 东八区当天 00:00 对应的 UTC 时间 */
export function cnDayStart(now = new Date()) {
  const cn = new Date(now.getTime() + 8 * 3600_000);
  return new Date(Date.UTC(cn.getUTCFullYear(), cn.getUTCMonth(), cn.getUTCDate()) - 8 * 3600_000);
}

/** 到期分桶：overdue（已逾期）/ today（今天）/ soon（3 天内）/ null（更晚或已无效） */
export function dueBucket(dueDate, now = new Date()) {
  const start = cnDayStart(now).getTime();
  const end = start + DAY;
  const soonEnd = end + 3 * DAY;
  const t = dueDate.getTime();
  if (t < start) return "overdue";
  if (t < end) return "today";
  if (t < soonEnd) return "soon";
  return null;
}

/** 把同一用户的到期事项合成一条摘要；items 至少包含 code/subject/dueDate/projectName。 */
export function buildDueDigest(items, now = new Date()) {
  const start = cnDayStart(now).getTime();
  const buckets = { overdue: [], today: [], soon: [] };
  for (const item of items) {
    const bucket = item.bucket ?? dueBucket(item.dueDate, now);
    if (bucket) buckets[bucket].push({ ...item, bucket });
  }
  const ordered = [...buckets.overdue, ...buckets.today, ...buckets.soon];
  if (!ordered.length) return null;
  const parts = [];
  if (buckets.overdue.length) parts.push(`${buckets.overdue.length} 项已逾期`);
  if (buckets.today.length) parts.push(`${buckets.today.length} 项今天到期`);
  if (buckets.soon.length) parts.push(`${buckets.soon.length} 项 3 天内到期`);
  const title = `到期提醒：${parts.join(" · ")}`;
  const lines = ordered.slice(0, 8).map((item) => {
    const label = item.bucket === "overdue"
      ? `已逾期 ${Math.max(1, Math.ceil((start - item.dueDate.getTime()) / DAY))} 天`
      : item.bucket === "today" ? "今天到期" : `${fmt(item.dueDate)} 到期`;
    return `${item.code} ${item.subject}（${item.projectName} · ${label}）`;
  });
  if (ordered.length > lines.length) lines.push(`……另有 ${ordered.length - lines.length} 项，请到到期提醒查看`);
  return { title, body: lines.join("\n").slice(0, 500) };
}

/**
 * 生成到期摘要：每天 08:00（东八区）后运行；每个用户每天最多一条 kind=due 的站内通知。
 * 收件人 = 工作包负责人 + 关注者（仅当前项目成员，未停用）；并尊重 due.email / due.im 偏好进发件箱。
 */
export async function runDueNotifications(prisma, now = new Date()) {
  const cn = new Date(now.getTime() + 8 * 3600_000);
  if (cn.getUTCHours() < 8) return 0;

  const todayStart = cnDayStart(now);
  const todayEnd = new Date(todayStart.getTime() + DAY);
  const soonEnd = new Date(todayEnd.getTime() + 3 * DAY);

  const wps = await prisma.workPackage.findMany({
    where: {
      deletedAt: null,
      code: { startsWith: "WP-" },
      dueDate: { not: null, lt: soonEnd },
      status: { code: { not: "done" } },
      project: { archivedAt: null },
    },
    orderBy: { dueDate: "asc" },
    select: {
      code: true, subject: true, dueDate: true, projectId: true,
      project: { select: { name: true } },
      assignee: { select: { userId: true } },
      watchers: { select: { userId: true } },
    },
  });
  if (!wps.length) return 0;

  const projectIds = [...new Set(wps.map((w) => w.projectId))];
  const members = await prisma.projectMember.findMany({
    where: { projectId: { in: projectIds } },
    select: { projectId: true, userId: true, user: { select: { disabledAt: true } } },
  });
  const allowed = new Set(
    members.filter((m) => !m.user.disabledAt).map((m) => `${m.projectId}:${m.userId}`)
  );

  const byUser = new Map();
  for (const wp of wps) {
    if (!wp.dueDate) continue;
    const bucket = dueBucket(wp.dueDate, now);
    if (!bucket) continue;
    const recipients = new Set();
    if (wp.assignee) recipients.add(wp.assignee.userId);
    for (const w of wp.watchers) recipients.add(w.userId);
    for (const userId of recipients) {
      if (!allowed.has(`${wp.projectId}:${userId}`)) continue;
      let list = byUser.get(userId);
      if (!list) {
        list = [];
        byUser.set(userId, list);
      }
      list.push({ code: wp.code, subject: wp.subject, dueDate: wp.dueDate, projectName: wp.project.name, bucket });
    }
  }
  if (!byUser.size) return 0;

  const userIds = [...byUser.keys()];
  const existing = await prisma.notification.findMany({
    where: { userId: { in: userIds }, kind: "due", createdAt: { gte: todayStart } },
    select: { userId: true },
  });
  const already = new Set(existing.map((n) => n.userId));
  const targets = [...byUser.entries()].filter(([userId]) => !already.has(userId));
  if (!targets.length) return 0;

  const targetIds = targets.map(([userId]) => userId);
  const [prefs, users] = await Promise.all([
    prisma.userPreference.findMany({ where: { userId: { in: targetIds } }, select: { userId: true, notify: true } }),
    prisma.user.findMany({ where: { id: { in: targetIds } }, select: { id: true, email: true, name: true } }),
  ]);
  const prefMap = new Map(prefs.map((p) => [p.userId, (p.notify ?? {})]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const notifications = [];
  const outbox = [];
  for (const [userId, items] of targets) {
    const digest = buildDueDigest(items, now);
    if (!digest) continue;
    notifications.push({ userId, kind: "due", title: digest.title, body: digest.body, link: "/reminders" });
    const pref = prefMap.get(userId) ?? {};
    const user = userMap.get(userId);
    if (user) {
      if (pref["due.email"]) outbox.push({ channel: "email", to: user.email, subject: digest.title, body: digest.body });
      if (pref["due.im"]) outbox.push({ channel: "im", to: user.name, subject: digest.title, body: digest.body });
    }
  }
  if (!notifications.length) return 0;

  await prisma.$transaction([
    prisma.notification.createMany({ data: notifications }),
    ...(outbox.length ? [prisma.outbox.createMany({ data: outbox })] : []),
  ]);
  return notifications.length;
}

async function tick(prisma, now = new Date()) {
  const org = await prisma.organization.findUnique({ where: { id: 1 } });
  if (!org) return 0;
  if (!shouldRun(now, { enabled: org.weeklyAutoEnabled, weekday: org.weeklyAutoWeekday, time: org.weeklyAutoTime })) return 0;

  const system = await prisma.user.findFirst({ where: { isAdmin: true }, orderBy: { id: "asc" }, select: { id: true } });
  const projects = await prisma.project.findMany({ where: { archivedAt: null }, select: { id: true, name: true } });
  let created = 0;

  for (const project of projects) {
    try {
      const payload = await buildWeeklyReport(prisma, project.id, now);
      if (!payload) continue;
      const exists = await prisma.document.findFirst({ where: { projectId: project.id, category: "weekly", title: payload.title, deletedAt: null }, select: { id: true } });
      if (exists) continue;

      await prisma.$transaction(async (tx) => {
        const doc = await tx.document.create({ data: { projectId: project.id, title: payload.title, category: "weekly", version: "1", body: payload.body } });
        if (system) {
          await tx.auditLog.create({ data: { actorId: system.id, action: "auto_weekly", targetType: "project", targetId: project.id, detail: payload.title } });
          await tx.activity.create({ data: { projectId: project.id, actorId: system.id, action: "weekly.auto", targetType: "project", targetId: project.id, summary: `自动生成周报：${payload.title}` } });
        }
        const pms = await tx.projectMember.findMany({ where: { projectId: project.id, role: { code: "pm" } }, select: { userId: true } });
        if (pms.length) {
          await tx.notification.createMany({
            data: pms.map((m) => ({ userId: m.userId, kind: "weekly", title: `周报已生成：${project.name}`, body: payload.title, link: `/docs/${doc.id}` })),
          });
        }
      });
      created += 1;
    } catch (err) {
      console.error(`[weekly-cron] ${project.name} 失败：`, err?.message ?? err);
    }
  }
  if (created) console.log(`[weekly-cron] ${now.toISOString()} 生成 ${created} 份周报`);
  return created;
}

async function runOnce(now = new Date(), prismaClient = new PrismaClient()) {
  try {
    const weekly = await tick(prismaClient, now);
    const due = await runDueNotifications(prismaClient, now);
    return { weekly, due };
  } finally {
    await prismaClient.$disconnect();
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const interval = Number(process.env.WEEKLY_CHECK_MS ?? 60_000);
  const prisma = new PrismaClient();
  let lastKey = "";
  console.log("[weekly-cron] started, interval =", interval, "ms");
  const loop = async () => {
    const now = new Date();
    const key = `${now.getUTCFullYear()}-${now.getUTCMonth()}-${now.getUTCDate()}-${now.getUTCHours()}-${now.getUTCMinutes()}`;
    if (key !== lastKey) {
      lastKey = key;
      await tick(prisma, now).catch((e) => console.error("[weekly-cron]", e));
      await runDueNotifications(prisma, now).catch((e) => console.error("[due-cron]", e));
    }
  };
  await loop();
  setInterval(loop, interval);
}
