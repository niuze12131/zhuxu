import { prisma } from "@/lib/db";

export async function portfolio(projectIds?: number[]) {
  const inScope = projectIds ?? null;
  const scope = inScope ? { id: { in: inScope } } : {};
  const projects = await prisma.project.findMany({
    where: { archivedAt: null, ...scope },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
    select: {
      id: true, code: true, name: true, client: true, status: true, health: true,
      startDate: true, dueDate: true, warrantyStart: true, warrantyEnd: true, serviceEndDate: true,
      managerId: true,
    },
  });

  const [wps, doneWps, risks, vulns] = await Promise.all([
    prisma.workPackage.groupBy({ by: ["projectId"], where: { deletedAt: null, code: { startsWith: "WP-" }, ...(inScope ? { projectId: { in: inScope } } : {}) }, _count: { _all: true } }),
    prisma.workPackage.groupBy({ by: ["projectId"], where: { deletedAt: null, code: { startsWith: "WP-" }, status: { code: "done" }, ...(inScope ? { projectId: { in: inScope } } : {}) }, _count: { _all: true } }),
    prisma.riskDetail.findMany({ where: { wp: { deletedAt: null, ...(inScope ? { projectId: { in: inScope } } : {}) } }, select: { wp: { select: { projectId: true } }, status: true } }),
    prisma.vulnRecord.findMany({ where: { deletedAt: null, ...(inScope ? { projectId: { in: inScope } } : {}) }, select: { projectId: true, status: true } }),
  ]);

  const wpCount = new Map(wps.map((w) => [w.projectId, w._count._all]));
  const doneCount = new Map(doneWps.map((w) => [w.projectId, w._count._all]));
  const riskOpen = new Map<number, number>();
  for (const r of risks) {
    if (["closed", "mitigated"].includes(r.status)) continue;
    const pid = r.wp.projectId;
    riskOpen.set(pid, (riskOpen.get(pid) ?? 0) + 1);
  }
  const vulnOpen = new Map<number, number>();
  for (const v of vulns) {
    if (["closed", "accepted"].includes(v.status)) continue;
    vulnOpen.set(v.projectId, (vulnOpen.get(v.projectId) ?? 0) + 1);
  }

  const managerIds = [...new Set(projects.map((p) => p.managerId))];
  const managers = await prisma.user.findMany({ where: { id: { in: managerIds } }, select: { id: true, name: true } });
  const managerName = new Map(managers.map((m) => [m.id, m.name]));

  return projects.map((p) => {
    const warranty = warrantyState(p.warrantyEnd);
    return {
      ...p,
      manager: managerName.get(p.managerId) ?? "—",
      wps: wpCount.get(p.id) ?? 0,
      done: doneCount.get(p.id) ?? 0,
      risks: riskOpen.get(p.id) ?? 0,
      vulns: vulnOpen.get(p.id) ?? 0,
      warranty,
    };
  });
}

export function warrantyState(end: Date | null) {
  if (!end) return { key: "none", label: "未进入质保", badge: "badge-gray", days: null as number | null };
  const days = Math.ceil((new Date(end).getTime() - Date.now()) / 86400000);
  if (days < 0) return { key: "expired", label: `已过保 ${Math.abs(days)} 天`, badge: "badge-red", days };
  if (days <= 90) return { key: "expiring", label: `临期 ${days} 天`, badge: "badge-amber", days };
  return { key: "active", label: `在保 ${days} 天`, badge: "badge-green", days };
}
