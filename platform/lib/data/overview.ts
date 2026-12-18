import { prisma } from "@/lib/db";
import { cnStartOfDay } from "@/lib/date";

export async function overview(projectId: number) {
  const now = new Date();
  const todayStart = cnStartOfDay(now);

  const [
    project,
    total,
    done,
    overdue,
    inProgress,
    blocked,
    milestones,
    risks,
    activity,
    phases,
    deliverableGroups,
    deliverablesTodo,
    activeTasks,
    memberCount,
  ] = await Promise.all([
    prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: {
        name: true, code: true, client: true, status: true, health: true, visibility: true,
        startDate: true, dueDate: true, warrantyEnd: true, managerId: true,
      },
    }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "done" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { lt: todayStart }, status: { code: { not: "done" } } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "in_progress" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, status: { code: "blocked" } } }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, type: { code: "milestone" } },
      orderBy: { dueDate: "asc" },
      select: { id: true, code: true, subject: true, dueDate: true, completedAt: true, status: { select: { name: true, code: true } } },
    }),
    prisma.riskDetail.findMany({
      where: { wp: { projectId, deletedAt: null }, status: { notIn: ["closed", "mitigated"] } },
      orderBy: { dueDate: "asc" },
      select: { id: true, category: true, level: true, dueDate: true, wp: { select: { subject: true } } },
    }),
    prisma.activity.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, action: true, summary: true, createdAt: true, actorId: true },
    }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, type: { code: "phase" } },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { id: true, code: true, subject: true, progress: true, startDate: true, dueDate: true, status: { select: { name: true, code: true } } },
    }),
    prisma.deliverable.groupBy({ by: ["status"], where: { projectId, deletedAt: null }, _count: { _all: true } }),
    prisma.deliverable.findMany({
      where: { projectId, deletedAt: null, status: { in: ["pending", "submitted", "rejected"] } },
      orderBy: { plannedDate: "asc" },
      take: 3,
      select: { id: true, title: true, status: true, plannedDate: true },
    }),
    prisma.workPackage.findMany({
      where: {
        projectId, deletedAt: null, code: { startsWith: "WP-" }, type: { code: "task" },
        status: { code: { not: "done" } },
      },
      orderBy: { dueDate: "asc" },
      select: {
        id: true, code: true, subject: true, dueDate: true, progress: true,
        status: { select: { code: true, name: true } },
        assignee: { select: { user: { select: { name: true } } } },
      },
    }),
    prisma.projectMember.count({ where: { projectId } }),
  ]);

  const userIds = [...new Set([project.managerId, ...activity.map((a) => a.actorId)])];
  const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } });
  const nameOf = new Map(users.map((u) => [u.id, u.name]));

  return {
    project,
    managerName: nameOf.get(project.managerId) ?? "—",
    memberCount,
    total,
    done,
    overdue,
    inProgress,
    blocked,
    milestones,
    risks,
    activity,
    actorName: nameOf,
    phases,
    deliverableGroups,
    deliverablesTodo,
    activeTasks,
  };
}
