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
    select: { id: true, title: true, kind: true, status: true, plannedDate: true, submittedAt: true, acceptedAt: true, rejectReason: true, workPackage: { select: { code: true } } },
  });
}

export async function getDeliverable(id: number) {
  return prisma.deliverable.findUnique({
    where: { id },
    select: { id: true, projectId: true, title: true, kind: true, status: true, plannedDate: true, submittedAt: true, acceptedAt: true, rejectReason: true, ownerId: true, workPackageId: true, workPackage: { select: { code: true, subject: true } }, records: { orderBy: { acceptedAt: "desc" }, select: { id: true, acceptedAt: true, result: true, signerName: true, issues: true } } },
  });
}
