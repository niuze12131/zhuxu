import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { auditWhere, type AuditFilters } from "@/lib/data/audit";
import { toCsv } from "@/lib/domain/csv";
import { fmtDT } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return new Response("未登录", { status: 401 });
  if (!user.isAdmin) return new Response("仅平台管理员可导出审计日志", { status: 403 });

  const url = new URL(req.url);
  const filters: AuditFilters = {
    action: url.searchParams.get("action") || undefined,
    actorId: url.searchParams.get("actor") ? Number(url.searchParams.get("actor")) : undefined,
    days: url.searchParams.get("days") ? Number(url.searchParams.get("days")) : undefined,
  };

  const rows = await prisma.auditLog.findMany({ where: auditWhere(filters), orderBy: { createdAt: "desc" }, take: 5000 });
  const actors = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.actorId))] } }, select: { id: true, name: true } });
  const name = new Map(actors.map((a) => [a.id, a.name]));

  const csv = toCsv(
    ["时间", "操作人", "动作", "对象类型", "对象ID", "IP", "说明"],
    rows.map((r) => [fmtDT(r.createdAt), name.get(r.actorId) ?? String(r.actorId), r.action, r.targetType, r.targetId ?? "", r.ip ?? "", r.detail ?? ""]),
  );

  await prisma.auditLog.create({
    data: { actorId: user.id, action: "export", targetType: "audit_log", detail: `${rows.length} 行（动作=${filters.action ?? "全部"} / 用户=${filters.actorId ?? "全部"} / 近${filters.days ?? "全部"}天）` },
  });

  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="audit-${new Date().toISOString().slice(0, 10)}.csv"; filename*=UTF-8''${encodeURIComponent("审计日志")}.csv`,
    },
  });
}
