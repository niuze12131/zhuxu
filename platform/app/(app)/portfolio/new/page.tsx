export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { canCreateProject } from "./actions";
import { plusDaysCN, ymdCN } from "@/lib/date";
import { CreateProjectForm } from "./form";
import { TEMPLATE_LABEL, type ProjectTemplate } from "@/lib/domain/project-template";

export default async function NewProjectPage() {
  const org = await prisma.organization.findUnique({ where: { id: 1 }, select: { defaultTemplate: true } });
  const template = (org?.defaultTemplate ?? "standard") as ProjectTemplate;
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!(await canCreateProject(user.id))) redirect("/portfolio?denied=create");

  const users = await prisma.user.findMany({ where: { disabledAt: null }, orderBy: { id: "asc" }, select: { id: true, name: true, globalRole: true } });
  const pms = users.filter((u) => u.globalRole === "pm");
  const year = new Date().getFullYear();

  const today = new Date();
  const iso = (d: Date) => ymdCN(d);
  const plusDays = (n: number) => plusDaysCN(n);

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">
            <Link href="/portfolio" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 项目总览</Link>
            新建项目
          </h1>
          <div className="page-sub">在下方选择阶段模板（默认取组织配置：{TEMPLATE_LABEL[template]}）<br />需要指定项目经理与项目负责人；项目角色由账号的全局角色决定</div>
        </div>
      </div>

      <div className="card form-page">
        <div className="card-head"><div className="card-title">基本信息</div></div>
        <div className="card-body">
          <CreateProjectForm defaultTemplate={template}
            users={users}
            pms={pms}
            year={year}
            today={iso(today)}
            plus90={plusDays(90)}
            defaultManagerId={user.id}
            defaultPmId={user.globalRole === "pm" ? user.id : pms[0]?.id}
          />
        </div>
      </div>
    </div>
  );
}
