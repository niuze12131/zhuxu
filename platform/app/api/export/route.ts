import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { toCsv } from "@/lib/domain/csv";
import { buildXlsx } from "@/lib/xlsx";
import { fmtYMD } from "@/lib/format";
import { cnStartOfDay } from "@/lib/date";

export const dynamic = "force-dynamic";

const WP_FIELDS: Record<string, { header: string; get: (w: any) => string | number | null }> = {
  code: { header: "编号", get: (w) => w.code },
  subject: { header: "工作包", get: (w) => w.subject },
  type: { header: "类型", get: (w) => w.type.name },
  status: { header: "状态", get: (w) => w.status.name },
  priority: { header: "优先级", get: (w) => w.priority?.name ?? "" },
  owner: { header: "负责人", get: (w) => w.assignee?.user.name ?? "" },
  start: { header: "开始", get: (w) => fmtYMD(w.startDate) },
  due: { header: "截止", get: (w) => fmtYMD(w.dueDate) },
  progress: { header: "进度", get: (w) => `${w.progress}%` },
  estimate: { header: "预估工时", get: (w) => w.estimatedHours ?? "" },
};

const VULN_FIELDS: Record<string, { header: string; get: (v: any) => string | number | null }> = {
  code: { header: "编号", get: (v) => v.code },
  title: { header: "漏洞", get: (v) => v.title },
  level: { header: "等级", get: (v) => v.level },
  status: { header: "状态", get: (v) => v.status },
  asset: { header: "资产", get: (v) => v.asset },
  found: { header: "发现", get: (v) => fmtYMD(v.foundAt) },
  due: { header: "整改期限", get: (v) => fmtYMD(v.dueAt) },
  cvss: { header: "CVSS", get: (v) => v.cvss ?? "" },
};

const REQ_FIELDS: Record<string, { header: string; get: (r: any) => string | number | null }> = {
  code: { header: "编号", get: (r) => r.code },
  kind: { header: "类型", get: (r) => (r.kind === "requirement" ? "需求" : "缺陷") },
  title: { header: "标题", get: (r) => r.title },
  module: { header: "模块", get: (r) => r.module },
  status: { header: "状态", get: (r) => r.status },
  level: { header: "级别", get: (r) => r.severity ?? r.priority ?? "" },
  version: { header: "版本", get: (r) => r.version ?? "" },
  expect: { header: "期望日期", get: (r) => (r.expectAt ? fmtYMD(r.expectAt) : "") },
};

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return new Response("未登录", { status: 401 });

  const url = new URL(req.url);
  const type = url.searchParams.get("type") ?? "wp";
  const fieldsParam = url.searchParams.get("fields") ?? "";
  const project = await currentProject();
  if (!project) return new Response("没有项目", { status: 400 });

  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "project.export", { isAdmin: user.isAdmin })) {
    return new Response("当前角色不能导出", { status: 403 });
  }

  let headers: string[] = [];
  let rows: (string | number | null)[][] = [];

  if (type === "vuln") {
    const keys = (fieldsParam || "code,title,level,status,asset,due").split(",").filter((k) => VULN_FIELDS[k]);
    const list = await prisma.vulnRecord.findMany({ where: { projectId: project.id, deletedAt: null }, orderBy: { dueAt: "asc" } });
    headers = keys.map((k) => VULN_FIELDS[k].header);
    rows = list.map((v) => keys.map((k) => VULN_FIELDS[k].get(v)));
  } else if (type === "reqbug") {
    const keys = (fieldsParam || "code,kind,title,module,status,level,version,expect").split(",").filter((k) => REQ_FIELDS[k]);
    const list = await prisma.reqBugRecord.findMany({ where: { projectId: project.id, deletedAt: null }, orderBy: { code: "asc" } });
    headers = keys.map((k) => REQ_FIELDS[k].header);
    rows = list.map((r) => keys.map((k) => REQ_FIELDS[k].get(r)));
  } else if (type === "baseline") {
    // 基线跨版长表：编号 / 工作包 / 版本 / 理由 / 基线时间 / 完成日期 / 较上一版(天)
    const versions = await prisma.projectBaseline.findMany({
      where: { projectId: project.id },
      orderBy: { version: "asc" },
      select: { id: true, version: true, reason: true, createdAt: true },
    });
    const ordered = versions;
    headers = ["编号", "工作包", "基线版本", "基线理由", "基线时间", "完成日期", "较上一版(天)"];
    const dueByVersion = new Map<number, Map<number, Date>>();
    for (const v of ordered) {
      const items = await prisma.baselineItem.findMany({ where: { baselineId: v.id }, select: { wpId: true, dueDate: true } });
      dueByVersion.set(v.version, new Map(items.map((i) => [i.wpId, i.dueDate])));
    }
    const wpIds = [...new Set([...dueByVersion.values()].flatMap((m) => [...m.keys()]))];
    const wps = await prisma.workPackage.findMany({ where: { id: { in: wpIds } }, select: { id: true, code: true, subject: true } });
    const wpMap = new Map(wps.map((w) => [w.id, w]));
    const dayOf = (d: Date) => Math.floor((cnStartOfDay(d).getTime()) / 86400000);

    rows = [];
    for (let idx = 0; idx < ordered.length; idx++) {
      const v = ordered[idx];
      const cur = dueByVersion.get(v.version)!;
      const prev = idx > 0 ? dueByVersion.get(ordered[idx - 1].version)! : null;
      for (const [wpId, due] of cur) {
        const w = wpMap.get(wpId);
        if (!w) continue;
        const prevDue = prev?.get(wpId);
        const delta = prevDue ? dayOf(due) - dayOf(prevDue) : null;
        rows.push([
          w.code,
          w.subject,
          `v${v.version}`,
          v.reason ?? "",
          fmtYMD(v.createdAt),
          fmtYMD(due),
          delta === null ? "" : delta > 0 ? `+${delta}` : String(delta),
        ]);
      }
    }
  } else {
    const keys = (fieldsParam || "code,subject,type,status,priority,owner,start,due,progress").split(",").filter((k) => WP_FIELDS[k]);
    const list = await prisma.workPackage.findMany({
      where: { projectId: project.id, deletedAt: null, code: { startsWith: "WP-" } },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: {
        code: true, subject: true, startDate: true, dueDate: true, progress: true, estimatedHours: true,
        type: { select: { name: true } }, status: { select: { name: true } }, priority: { select: { name: true } },
        assignee: { select: { user: { select: { name: true } } } },
      },
    });
    headers = keys.map((k) => WP_FIELDS[k].header);
    rows = list.map((w) => keys.map((k) => WP_FIELDS[k].get(w)));
  }

  const format = url.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "export", targetType: type === "wp" ? "work_package" : type, detail: `${rows.length} 行 / ${headers.length} 列 / ${format}` },
  });

  const TYPE_LABEL: Record<string, string> = { wp: "工作包", vuln: "漏洞", reqbug: "需求缺陷", baseline: "基线偏差" };
  const base = `${TYPE_LABEL[type] ?? type}_${new Date().toISOString().slice(0, 10)}`;
  if (format === "xlsx") {
    const buf = buildXlsx(TYPE_LABEL[type] ?? type, [headers, ...rows.map((r) => r.map((c) => c ?? ""))]);
    return new Response(new Uint8Array(buf), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="export.xlsx"; filename*=UTF-8''${encodeURIComponent(base)}.xlsx`,
      },
    });
  }
  const csv = toCsv(headers, rows);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="export.csv"; filename*=UTF-8''${encodeURIComponent(base)}.csv`,
    },
  });
}
