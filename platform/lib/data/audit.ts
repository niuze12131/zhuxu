import { prisma } from "@/lib/db";

export type AuditFilters = { action?: string; actorId?: number; days?: number };

export const AUDIT_ACTIONS = [
  "login", "logout", "export", "import", "change_password", "overwrite_save",
  "update_work_package", "bulk_update_status", "delete_work_package", "close_vuln",
  "close_reqbug", "submit_deliverable", "accept_deliverable", "generate_weekly",
  "upload_attachment", "restore", "purge", "change_member_role", "grant_admin",
] as const;

export function auditWhere(f: AuditFilters) {
  return {
    ...(f.action ? { action: f.action } : {}),
    ...(f.actorId ? { actorId: f.actorId } : {}),
    ...(f.days ? { createdAt: { gte: new Date(Date.now() - f.days * 86400000) } } : {}),
  };
}

export async function listAudit(f: AuditFilters & { take?: number }) {
  return prisma.auditLog.findMany({
    where: auditWhere(f),
    orderBy: { createdAt: "desc" },
    take: f.take ?? 50,
    select: { id: true, actorId: true, action: true, targetType: true, targetId: true, detail: true, ip: true, createdAt: true },
  });
}

export async function auditStats(f: AuditFilters) {
  const [total, byAction] = await Promise.all([
    prisma.auditLog.count({ where: auditWhere(f) }),
    prisma.auditLog.groupBy({ by: ["action"], where: auditWhere(f), _count: { _all: true } }),
  ]);
  return { total, byAction: byAction.map((b) => ({ action: b.action, count: b._count._all })).sort((a, b) => b.count - a.count) };
}
