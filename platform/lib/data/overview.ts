import { prisma } from "@/lib/db";

export async function overview(projectId: number) {
  const [project, total, done, overdue, inProgress, milestones, risks, activity, reminders, blocked] = await Promise.all([
    prisma.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true, code: true, health: true, startDate: true, dueDate: true, warrantyEnd: true } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "done" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { lt: new Date() }, status: { code: { not: "done" } } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "in_progress" } } }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, type: { code: "milestone" } },
      orderBy: { dueDate: "asc" }, take: 4,
      select: { id: true, code: true, subject: true, dueDate: true, status: { select: { name: true, code: true } } },
    }),
    prisma.riskDetail.findMany({
      where: { wp: { projectId, deletedAt: null }, status: { notIn: ["closed", "mitigated"] } },
      orderBy: { dueDate: "asc" }, take: 4,
      select: { id: true, category: true, level: true, dueDate: true, wp: { select: { subject: true } } },
    }),
    prisma.activity.findMany({ where: { projectId }, orderBy: { createdAt: "desc" }, take: 8, select: { id: true, action: true, summary: true, createdAt: true, actorId: true } }),
    prisma.reminderAck.count({ where: { key: { startsWith: "workpackage:" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, status: { code: "blocked" } } }),
  ]);

  const actors = await prisma.user.findMany({ where: { id: { in: [...new Set(activity.map((a) => a.actorId))] } }, select: { id: true, name: true } });
  const actorName = new Map(actors.map((a) => [a.id, a.name]));

  return { project, total, done, overdue, inProgress, blocked, milestones, risks, activity, actorName, ackCount: reminders };
}
