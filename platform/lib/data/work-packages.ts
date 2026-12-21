import { prisma } from "@/lib/db";
import { resolveCurrentProject } from "@/lib/data/projects";
import { fmtDT } from "@/lib/format";
import { isOverdueCN, ymdCN } from "@/lib/date";

export type WpFilters = {
  projectId: number;
  status?: string;
  assignee?: number;
  q?: string;
  page?: number;
  pageSize?: number;
};

export const PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 500;

export type WpListRow = {
  id: number;
  code: string;
  subject: string;
  startDate: Date | null;
  dueDate: Date | null;
  progress: number;
  updatedAt: Date;
  estimatedHours: number | null;
  completedAt: Date | null;
  type: { code: string; name: string };
  status: { code: string; name: string };
  priority: { code: string; name: string } | null;
  assignee: { id: number; user: { name: string } } | null;
  parentId: number | null;
  depth: number;
  hasChildren: boolean;
};

export async function listWorkPackages(f: WpFilters) {
  const page = Math.max(1, f.page ?? 1);
  const size = Math.min(MAX_PAGE_SIZE, Math.max(1, f.pageSize ?? PAGE_SIZE));
  const where = {
    projectId: f.projectId,
    deletedAt: null,
    code: { startsWith: "WP-" },
    ...(f.status ? { status: { code: f.status } } : {}),
    ...(f.assignee ? { assigneeId: f.assignee } : {}),
    ...(f.q ? { OR: [{ subject: { contains: f.q } }, { code: { contains: f.q } }] } : {}),
  };

  const [rows, statuses, members] = await Promise.all([
    prisma.workPackage.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: {
        id: true, code: true, subject: true, startDate: true, dueDate: true,
        progress: true, updatedAt: true, estimatedHours: true, parentId: true, completedAt: true,
        type: { select: { code: true, name: true } },
        status: { select: { code: true, name: true } },
        priority: { select: { code: true, name: true } },
        assignee: { select: { id: true, user: { select: { name: true } } } },
      },
    }),
    prisma.wpStatus.findMany({ orderBy: { sort: "asc" } }),
    prisma.projectMember.findMany({
      where: { projectId: f.projectId },
      select: { id: true, role: { select: { code: true } }, user: { select: { name: true } } },
    }),
  ]);

  // 建树：父在前、子在后；父级不在结果集里时按顶层处理
  const byId = new Map(rows.map((r) => [r.id, r]));
  const childrenOf = new Map<number | null, typeof rows>();
  for (const r of rows) {
    const parentKey = r.parentId && byId.has(r.parentId) ? r.parentId : null;
    const list = childrenOf.get(parentKey) ?? [];
    list.push(r);
    childrenOf.set(parentKey, list);
  }
  const byCode = (a: (typeof rows)[number], b: (typeof rows)[number]) => a.code.localeCompare(b.code, "zh-CN");
  for (const list of childrenOf.values()) list.sort(byCode);

  const roots = (childrenOf.get(null) ?? []).sort(byCode);
  const pageCount = Math.max(1, Math.ceil(roots.length / size));
  const pageRoots = roots.slice((page - 1) * size, page * size);

  const flat: WpListRow[] = [];
  const walk = (node: (typeof rows)[number], depth: number) => {
    const kids = childrenOf.get(node.id) ?? [];
    flat.push({ ...node, depth, hasChildren: kids.length > 0 });
    for (const k of kids) walk(k, depth + 1);
  };
  for (const r of pageRoots) walk(r, 0);

  // 当前筛选集的状态统计（用于列表摘要条；与分页无关）
  const summary = {
    total: rows.length,
    inProgress: rows.filter((r) => r.status.code === "in_progress").length,
    blocked: rows.filter((r) => r.status.code === "blocked").length,
    overdue: rows.filter((r) => r.status.code !== "done" && isOverdueCN(r.dueDate)).length,
    done: rows.filter((r) => r.status.code === "done").length,
  };

  return { page, size, total: rows.length, pageCount, rows: flat, statuses, members, summary };
}

export async function getWorkPackage(id: number) {
  return prisma.workPackage.findUnique({
    where: { id },
    select: {
      id: true, code: true, subject: true, description: true, note: true,
      startDate: true, dueDate: true, progress: true, estimatedHours: true,
      createdAt: true, updatedAt: true, deletedAt: true, projectId: true, parentId: true,
      type: { select: { code: true, name: true } },
      status: { select: { code: true, name: true } },
      priority: { select: { code: true, name: true } },
      assignee: { select: { id: true, userId: true, user: { select: { name: true } } } },
      parent: { select: { id: true, code: true, subject: true } },
      risk: true,
      _count: { select: { children: true, deliverables: true } },
    },
  });
}

export async function currentProject() {
  return resolveCurrentProject();
}


/** 当前用户是否关注了该工作包（详情页「关注」按钮） */
export async function getWpWatchState(wpId: number, userId: number) {
  const watcher = await prisma.watcher.findUnique({ where: { wpId_userId: { wpId, userId } }, select: { userId: true } });
  return { watching: Boolean(watcher) };
}

/** 详情页可选的负责人（该项目成员） */
export async function getWpAssignees(projectId: number) {
  return prisma.projectMember.findMany({
    where: { projectId },
    orderBy: { id: "asc" },
    select: { id: true, user: { select: { name: true } } },
  });
}

/** 详情页可选优先级 */
export async function getWpPriorities() {
  return prisma.priority.findMany({ orderBy: { sort: "asc" }, select: { code: true, name: true } });
}

/** 工作包变更记录 */
export async function getWpActivities(wpId: number) {
  const rows = await prisma.activity.findMany({
    where: { targetType: "work_package", targetId: wpId },
    orderBy: { createdAt: "desc" },
    take: 12,
    select: { id: true, action: true, summary: true, createdAt: true, actorId: true },
  });
  const actors = await prisma.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.actorId))] } },
    select: { id: true, name: true },
  });
  const nameOf = new Map(actors.map((a) => [a.id, a.name]));
  return rows.map((r) => ({ ...r, actorName: nameOf.get(r.actorId) ?? "系统" }));
}

/** 详情页附件 */
export async function getWpAttachments(wpId: number) {
  const rows = await prisma.attachment.findMany({
    where: { wpId, kind: "file" },
    orderBy: { createdAt: "desc" },
    select: { id: true, filename: true, size: true, createdAt: true, uploadedBy: true },
  });
  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.uploadedBy))] } },
    select: { id: true, name: true },
  });
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  return rows.map((r) => ({ id: r.id, filename: r.filename, size: r.size, createdAt: r.createdAt, uploader: nameOf.get(r.uploadedBy) ?? "—" }));
}

/** 详情页工时 */
export async function getWpTimeEntries(wpId: number, currentUserId: number) {
  const rows = await prisma.timeEntry.findMany({
    where: { wpId },
    orderBy: [{ spentOn: "desc" }, { id: "desc" }],
    select: { id: true, userId: true, hours: true, spentOn: true, note: true, user: { select: { name: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    userName: r.user.name,
    hours: r.hours,
    spentOn: ymdCN(r.spentOn),
    note: r.note,
    mine: r.userId === currentUserId,
  }));
}

/** 可选父工作包（同项目、排除自身与后代） */
export async function getParentCandidates(projectId: number, wpId: number) {
  const all = await prisma.workPackage.findMany({
    where: { projectId, deletedAt: null, code: { startsWith: "WP-" } },
    orderBy: { code: "asc" },
    select: { id: true, code: true, subject: true, parentId: true },
  });
  const banned = new Set<number>([wpId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const w of all) {
      if (w.parentId && banned.has(w.parentId) && !banned.has(w.id)) {
        banned.add(w.id);
        changed = true;
      }
    }
  }
  return all.filter((w) => !banned.has(w.id)).map((w) => ({ id: w.id, code: w.code, subject: w.subject }));
}


/** 工作包进展备注（多条） */
export async function getWpNotes(wpId: number, currentUserId: number) {
  const rows = await prisma.comment.findMany({
    where: { wpId },
    orderBy: { createdAt: "asc" },
    select: { id: true, body: true, createdAt: true, authorId: true },
  });
  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.authorId))] } },
    select: { id: true, name: true },
  });
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  return rows.map((r) => ({
    id: r.id,
    body: r.body,
    createdAt: fmtDT(r.createdAt),
    authorName: nameOf.get(r.authorId) ?? "—",
    mine: r.authorId === currentUserId,
  }));
}


/** 子工作包列表 */
export async function getWpChildren(parentId: number) {
  const rows = await prisma.workPackage.findMany({
    where: { parentId, deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, code: true, subject: true, progress: true, status: { select: { code: true, name: true } } },
  });
  return rows.map((r) => ({ id: r.id, code: r.code, subject: r.subject, progress: r.progress, statusCode: r.status.code, statusName: r.status.name }));
}
