export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { EditProjectForm } from "./form";
import { TemplatePanel } from "./template-panel";
import { TEMPLATE_LABEL, TEMPLATE_PHASES } from "@/lib/domain/project-template";

import { ymdCN } from "@/lib/date";

const iso = (d: Date | null) => ymdCN(d);

export default async function EditProjectPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const current = await currentProject();
  if (!current) redirect("/portfolio");

  const membership = await projectRole(user.id, current.id);
  if (!user.isAdmin && (!membership || !can(membership.role, "project.editInfo", { isAdmin: user.isAdmin }))) {
    redirect("/overview?denied=edit");
  }

  const users = await prisma.user.findMany({ where: { disabledAt: null }, orderBy: { id: "asc" }, select: { id: true, name: true } });

  const project = await prisma.project.findUnique({
    where: { id: current.id },
    select: {
      id: true, code: true, name: true, client: true, status: true, health: true, visibility: true, managerId: true,
      startDate: true, dueDate: true, warrantyStart: true, warrantyEnd: true, warrantySla: true, templateCode: true,
    },
  });
  if (!project) redirect("/portfolio");

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">
            <Link href="/overview" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 概览</Link>
            编辑项目信息
          </h1>
          <div className="page-sub">{project.code} · 质保起止与 SLA 也在这里维护</div>
        </div>
      </div>

      <div className="card form-page">
        <div className="card-head"><div className="card-title">基本信息</div></div>
        <div className="card-body">
          <EditProjectForm
            project={{
              id: project.id,
              name: project.name,
              client: project.client,
              status: project.status,
              health: project.health,
              visibility: project.visibility,
              managerId: project.managerId,
              managers: users,
              startDate: iso(project.startDate),
              dueDate: iso(project.dueDate),
              warrantyStart: iso(project.warrantyStart),
              warrantyEnd: iso(project.warrantyEnd),
              warrantySla: project.warrantySla ?? "",
            }}
          />
        </div>
      </div>

      <TemplatePanel
        projectId={project.id}
        template={project.templateCode}
        label={TEMPLATE_LABEL}
        phases={[...TEMPLATE_PHASES]}
      />
    </div>
  );
}
