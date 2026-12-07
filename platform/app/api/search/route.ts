import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { currentProject } from "@/lib/data/work-packages";

export const dynamic = "force-dynamic";

type Hit = { group: string; label: string; meta?: string; href: string };

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ hits: [] }, { status: 401 });

  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  const project = await currentProject();
  if (!project) return NextResponse.json({ hits: [] });
  if (!q) return NextResponse.json({ hits: [] });

  const [wps, vulns, reqbugs, docs, members] = await Promise.all([
    prisma.workPackage.findMany({
      where: { projectId: project.id, deletedAt: null, code: { startsWith: "WP-" }, OR: [{ subject: { contains: q } }, { code: { contains: q } }] },
      take: 5,
      select: { id: true, code: true, subject: true },
    }),
    prisma.vulnRecord.findMany({
      where: { projectId: project.id, deletedAt: null, OR: [{ title: { contains: q } }, { code: { contains: q } }] },
      take: 4,
      select: { id: true, code: true, title: true },
    }),
    prisma.reqBugRecord.findMany({
      where: { projectId: project.id, deletedAt: null, OR: [{ title: { contains: q } }, { code: { contains: q } }] },
      take: 4,
      select: { id: true, code: true, title: true, kind: true },
    }),
    prisma.document.findMany({
      where: { projectId: project.id, deletedAt: null, OR: [{ title: { contains: q } }, { body: { contains: q } }] },
      take: 4,
      select: { id: true, title: true, category: true },
    }),
    prisma.projectMember.findMany({
      where: { projectId: project.id, user: { name: { contains: q } } },
      take: 4,
      select: { id: true, role: { select: { name: true } }, user: { select: { name: true } } },
    }),
  ]);

  const PAGES: { key: string; label: string }[] = [
    { key: "/dashboard", label: "工作台" },
    { key: "/portfolio", label: "项目总览" },
    { key: "/reminders", label: "到期提醒" },
    { key: "/work-packages", label: "工作包" },
    { key: "/gantt", label: "时间线" },
    { key: "/board", label: "看板" },
    { key: "/risks", label: "风险登记" },
    { key: "/vulns", label: "漏洞登记" },
    { key: "/reqbug", label: "需求登记" },
    { key: "/deliverables", label: "交付物验收" },
    { key: "/weekly", label: "周报" },
    { key: "/forum", label: "讨论区" },
    { key: "/meetings", label: "会议" },
    { key: "/members", label: "成员与权限" },
    { key: "/admin", label: "平台设置" },
  ];

  const ACTIONS: { label: string; meta: string; href: string; keywords: string }[] = [
    { label: "新建项目", meta: "操作", href: "/portfolio/new", keywords: "新建 创建 项目 project new" },
    { label: "新建工作包", meta: "操作", href: "/work-packages/new", keywords: "新建 创建 工作包 new" },
    { label: "导入工作包（CSV / XLSX）", meta: "操作", href: "/work-packages/import", keywords: "导入 import xlsx csv" },
    { label: "导出工作包", meta: "操作", href: "/api/export?type=wp&format=xlsx", keywords: "导出 export 下载" },
    { label: "生成周报", meta: "操作", href: "/weekly", keywords: "周报 weekly 报告" },
    { label: "查看到期提醒", meta: "操作", href: "/reminders", keywords: "提醒 到期 逾期" },
    { label: "查看我的账户", meta: "操作", href: "/account", keywords: "账户 密码 皮肤 通知" },
    { label: "平台设置", meta: "操作", href: "/admin", keywords: "设置 审计 回收站 通道" },
  ];
  const kw = q.toLowerCase();
  const actions = ACTIONS.filter((a) => a.label.includes(q) || a.keywords.toLowerCase().includes(kw));

  const hits: Hit[] = [
    ...PAGES.filter((p) => p.label.includes(q) || p.key.includes(q.toLowerCase())).map((p) => ({ group: "页面", label: p.label, meta: p.key, href: p.key })),
    ...wps.map((w) => ({ group: "工作包", label: w.subject, meta: w.code, href: `/work-packages/${w.id}` })),
    ...vulns.map((v) => ({ group: "漏洞", label: v.title, meta: v.code, href: `/vulns/${v.id}` })),
    ...reqbugs.map((r) => ({ group: r.kind === "requirement" ? "需求" : "缺陷", label: r.title, meta: r.code, href: `/reqbug/${r.id}` })),
    ...docs.map((d) => ({ group: "文档", label: d.title, meta: d.category, href: `/docs/${d.id}` })),
    ...members.map((m) => ({ group: "成员", label: m.user.name, meta: m.role.name, href: "/members" })),
    ...actions.map((a) => ({ group: "操作", label: a.label, meta: a.meta, href: a.href })),
  ];

  return NextResponse.json({ hits: hits.slice(0, 20) });
}
