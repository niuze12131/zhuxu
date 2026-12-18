import { prisma } from "@/lib/db";

export const WP_COLUMNS = [
  { key: "not_started", name: "未开始" },
  { key: "in_progress", name: "进行中" },
  { key: "blocked", name: "阻塞" },
  { key: "done", name: "已完成" },
];

export const REG_COLUMNS = [
  { key: "todo", name: "待处理" },
  { key: "doing", name: "进行中" },
  { key: "verify", name: "待验证" },
  { key: "closed", name: "已关闭" },
];

export type Card = {
  id: string;
  code: string;
  title: string;
  meta?: string;
  due?: Date;
  level?: string;
  kind: "wp" | "risk" | "vuln" | "req" | "bug";
  href: string;
  assigneeId?: number | null;
  assigneeName?: string | null;
  progress?: number;
  typeCode?: string;
};

export async function wpBoard(projectId: number) {
  const rows = await prisma.workPackage.findMany({
    where: { projectId, deletedAt: null, code: { startsWith: "WP-" } },
    orderBy: [{ sortOrder: "asc" }],
    select: { id: true, code: true, subject: true, dueDate: true, progress: true, assigneeId: true, type: { select: { code: true } }, status: { select: { code: true, name: true } }, assignee: { select: { user: { select: { name: true } } } } },
  });
  const cols = new Map(WP_COLUMNS.map((c) => [c.key, [] as Card[]]));
  for (const r of rows) {
    cols.get(r.status.code)?.push({
      id: String(r.id), code: r.code, title: r.subject, due: r.dueDate ?? undefined,
      kind: "wp", href: `/work-packages/${r.id}`,
      assigneeId: r.assigneeId, assigneeName: r.assignee?.user.name ?? null,
      progress: r.progress, typeCode: r.type.code,
    });
  }
  return cols;
}

const REG_MAP: Record<string, string> = {
  pending_review: "todo", confirmed: "todo", pending_confirm: "todo", pending: "todo",
  developing: "doing", fixing: "doing", watching: "doing", handling: "doing",
  pending_verify: "verify", retest: "verify",
  released: "closed", rejected: "closed", closed: "closed", wont_fix: "closed", accepted: "closed", mitigated: "closed",
};

export async function regBoard(projectId: number) {
  const [vulns, reqbugs, risks] = await Promise.all([
    prisma.vulnRecord.findMany({ where: { projectId, deletedAt: null }, select: { id: true, code: true, title: true, level: true, status: true, dueAt: true } }),
    prisma.reqBugRecord.findMany({ where: { projectId, deletedAt: null }, select: { id: true, code: true, kind: true, title: true, severity: true, priority: true, status: true, expectAt: true } }),
    prisma.riskDetail.findMany({ where: { wp: { projectId, deletedAt: null } }, select: { id: true, category: true, level: true, status: true, dueDate: true, wp: { select: { subject: true } } } }),
  ]);

  const cols = new Map(REG_COLUMNS.map((c) => [c.key, [] as Card[]]));
  for (const v of vulns) {
    cols.get(REG_MAP[v.status] ?? "todo")?.push({ id: `v-${v.id}`, code: v.code, title: v.title, meta: "漏洞", due: v.dueAt, level: v.level, kind: "vuln", href: `/vulns/${v.id}` });
  }
  for (const r of reqbugs) {
    cols.get(REG_MAP[r.status] ?? "todo")?.push({
      id: `r-${r.id}`, code: r.code, title: r.title, meta: r.kind === "requirement" ? "需求" : "缺陷",
      due: r.expectAt ?? undefined, level: r.severity ?? r.priority ?? undefined,
      kind: r.kind === "requirement" ? "req" : "bug", href: `/reqbug/${r.id}`,
    });
  }
  for (const k of risks) {
    cols.get(REG_MAP[k.status] ?? "todo")?.push({
      id: `k-${k.id}`, code: k.category === "risk" ? `R-${k.id}` : `I-${k.id}`, title: k.wp.subject,
      meta: k.category === "risk" ? "风险" : "问题", due: k.dueDate ?? undefined, level: k.level,
      kind: "risk", href: `/risks/${k.id}`,
    });
  }
  return cols;
}
