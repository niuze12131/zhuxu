import { prisma } from "@/lib/db";

export async function listVulns(projectId: number) {
  return prisma.vulnRecord.findMany({
    where: { projectId, deletedAt: null },
    orderBy: [{ dueAt: "asc" }],
    select: { id: true, code: true, title: true, level: true, status: true, dueAt: true, asset: true, ownerId: true, foundAt: true, retestResult: true, cvss: true },
  });
}

export async function getVuln(id: number) {
  return prisma.vulnRecord.findUnique({
    where: { id },
    select: { id: true, code: true, title: true, level: true, status: true, dueAt: true, foundAt: true, asset: true, type: true, source: true, description: true, plan: true, retestResult: true, ownerId: true, projectId: true, updatedAt: true, cvss: true },
  });
}

export async function listReqbugs(projectId: number) {
  return prisma.reqBugRecord.findMany({
    where: { projectId, deletedAt: null },
    orderBy: [{ kind: "desc" }, { expectAt: "asc" }],
    select: { id: true, code: true, kind: true, title: true, module: true, status: true, priority: true, severity: true, expectAt: true, version: true, ownerId: true },
  });
}

export async function getReqbug(id: number) {
  return prisma.reqBugRecord.findUnique({
    where: { id },
    select: { id: true, code: true, kind: true, title: true, module: true, source: true, status: true, priority: true, severity: true, expectAt: true, version: true, description: true, closedReason: true, ownerId: true, projectId: true, updatedAt: true },
  });
}

export async function listRisks(projectId: number) {
  return prisma.riskDetail.findMany({
    where: { wp: { projectId, deletedAt: null } },
    orderBy: [{ dueDate: "asc" }],
    select: { id: true, category: true, level: true, probability: true, impact: true, status: true, raised: true, dueDate: true, response: true, wp: { select: { id: true, code: true, subject: true, assignee: { select: { user: { select: { name: true } } } } } } },
  });
}

export async function getRisk(id: number) {
  return prisma.riskDetail.findUnique({
    where: { id },
    include: { wp: { select: { id: true, code: true, subject: true, projectId: true, assignee: { select: { user: { select: { name: true } } } } } } },
  });
}

export async function listDeliverables(projectId: number) {
  return prisma.deliverable.findMany({
    where: { projectId, deletedAt: null },
    orderBy: [{ plannedDate: "asc" }],
    select: { id: true, title: true, kind: true, status: true, plannedDate: true, submittedAt: true, acceptedAt: true, rejectReason: true, workPackage: { select: { code: true } }, _count: { select: { documents: true } } },
  });
}

export async function getDeliverable(id: number) {
  return prisma.deliverable.findUnique({
    where: { id },
    select: {
      id: true, projectId: true, title: true, kind: true, status: true, plannedDate: true, submittedAt: true, acceptedAt: true, rejectReason: true, ownerId: true, workPackageId: true,
      workPackage: { select: { code: true, subject: true } },
      records: { orderBy: { acceptedAt: "desc" }, select: { id: true, acceptedAt: true, result: true, signerName: true, issues: true } },
      documents: { orderBy: { id: "asc" }, select: { id: true, document: { select: { id: true, title: true, category: true, body: true } } } },
    },
  });
}

/** 漏洞趋势：近 N 个月新增 / 关闭 / 累计未关闭（东八区自然月） */
export async function getVulnTrend(projectId: number, months = 6) {
  const rows = await prisma.vulnRecord.findMany({
    where: { projectId, deletedAt: null },
    select: { foundAt: true, closedAt: true, status: true },
  });

  const now = new Date(Date.now() + 8 * 3600_000);
  const buckets: { key: string; label: string; start: number; end: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - 8 * 3600_000;
    const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - 8 * 3600_000;
    buckets.push({ key: `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}`, label: `${d.getUTCMonth() + 1}月`, start, end });
  }

  const opened = buckets.map((b) => rows.filter((r) => r.foundAt.getTime() >= b.start && r.foundAt.getTime() < b.end).length);
  const closed = buckets.map((b) => rows.filter((r) => r.closedAt && r.closedAt.getTime() >= b.start && r.closedAt.getTime() < b.end).length);
  const openTotal = buckets.map((b) => rows.filter((r) => r.foundAt.getTime() < b.end && (!r.closedAt || r.closedAt.getTime() >= b.end)).length);
  const estimated = rows.filter((r) => r.closedAt && ["closed", "accepted"].includes(r.status)).length;

  return { labels: buckets.map((b) => b.label), opened, closed, openTotal, total: rows.length, estimated };
}
