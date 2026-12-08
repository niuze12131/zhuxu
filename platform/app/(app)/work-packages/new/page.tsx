export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { NewWpForm } from "./form";
import { plusDaysCN, ymdCN } from "@/lib/date";

export default async function NewWorkPackagePage({ searchParams }: { searchParams: Promise<{ parent?: string }> }) {
  const sp = await searchParams;
  const parentId = Number(sp.parent ?? 0) || 0;
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const project = await currentProject();
  if (!project) redirect("/portfolio");

  const membership = await projectRole(user.id, project.id);
  if (!membership || !can(membership.role, "wp.create", { isAdmin: user.isAdmin })) {
    redirect("/work-packages?denied=create");
  }

  const parent = parentId
    ? await prisma.workPackage.findFirst({ where: { id: parentId, projectId: project.id, deletedAt: null }, select: { id: true, code: true, subject: true } })
    : null;

  const [types, statuses, priorities, members, phases] = await Promise.all([
    prisma.wpType.findMany({ orderBy: { sort: "asc" }, select: { code: true, name: true } }),
    prisma.wpStatus.findMany({ orderBy: { sort: "asc" }, select: { code: true, name: true } }),
    prisma.priority.findMany({ orderBy: { sort: "asc" }, select: { code: true, name: true } }),
    prisma.projectMember.findMany({
      where: { projectId: project.id },
      orderBy: { id: "asc" },
      select: { id: true, user: { select: { name: true } } },
    }),
    prisma.workPackage.findMany({
      where: { projectId: project.id, deletedAt: null, code: { startsWith: "WP-" } },
      orderBy: [{ type: { sort: "asc" } }, { code: "asc" }],
      select: { id: true, code: true, subject: true, type: { select: { name: true } } },
    }),
  ]);

  const iso = (d: Date) => ymdCN(d);
  const today = new Date();
  const plus = (n: number) => plusDaysCN(n);

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">
            <Link href="/work-packages" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 工作包</Link>
            新建工作包
          </h1>
          <div className="page-sub">
            {project.name} · 编号按 WP-XXXX 自动分配
            {parent ? ` · 作为「${parent.code} ${parent.subject}」的子工作包` : " · 创建后可继续编辑"}
          </div>
        </div>
      </div>

      <div className="card form-page">
        <div className="card-head"><div className="card-title">基本信息</div></div>
        <div className="card-body">
          <NewWpForm
            types={types}
            statuses={statuses}
            priorities={priorities}
            members={members.map((m) => ({ id: m.id, name: m.user.name }))}
            parent={parent}
            parentOptions={phases}
            defaultParentId={parent?.id ?? 0}
            defaultStart={iso(today)}
            defaultDue={plus(14)}
          />
        </div>
      </div>
    </div>
  );
}
