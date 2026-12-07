/**
 * 周报定时生成：每分钟检查组织配置（东八区），命中则给所有未归档项目生成周报快照。
 * 幂等：同一项目同一周区间只生成一份；生成后写审计、活动，并给项目经理发站内通知。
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

export async function buildWeeklyReport(prisma, projectId, now = new Date()) {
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

export async function runOnce(now = new Date(), prismaClient = new PrismaClient()) {
  try {
    return await tick(prismaClient, now);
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
    }
  };
  await loop();
  setInterval(loop, interval);
}
