export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { DeliverableForm } from "./form";
import { plusDaysCN } from "@/lib/date";

export default async function NewDeliverablePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const project = await currentProject();
  if (!project) redirect("/portfolio");
  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "project.editInfo", { isAdmin: user.isAdmin })) redirect("/deliverables?denied=create");

  const [wps, members] = await Promise.all([
    prisma.workPackage.findMany({
      where: { projectId: project.id, deletedAt: null, code: { startsWith: "WP-" } },
      orderBy: { code: "asc" },
      select: { id: true, code: true, subject: true },
    }),
    prisma.projectMember.findMany({
      where: { projectId: project.id },
      orderBy: { id: "asc" },
      select: { id: true, user: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="form-shell">
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title"><Link href="/deliverables" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 交付物验收</Link>新增交付物</h1>
          <div className="page-sub">{project.name} · 新增后状态为「待提交」，由负责人提交后进入验收</div>
        </div>
      </div>
      <div className="card form-page">
        <div className="card-head"><div className="card-title">交付物信息</div></div>
        <div className="card-body">
          <DeliverableForm
            defaultDate={plusDaysCN(14)}
            wps={wps.map((w) => ({ id: w.id, label: `${w.code} ${w.subject}` }))}
            members={members.map((x) => ({ id: x.id, name: x.user.name }))}
          />
        </div>
      </div>
    </div>
  );
}
