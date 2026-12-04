export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { todayCN } from "@/lib/date";
import { VulnForm } from "./form";

export default async function NewVulnPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const project = await currentProject();
  if (!project) redirect("/portfolio");
  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "vuln.manage", { isAdmin: user.isAdmin })) redirect("/vulns?denied=create");

  const members = await prisma.projectMember.findMany({
    where: { projectId: project.id },
    orderBy: { id: "asc" },
    select: { id: true, user: { select: { name: true } } },
  });

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title"><Link href="/vulns" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 漏洞登记</Link>登记漏洞</h1>
          <div className="page-sub">{project.name} · 编号按 VUL-NN 分配 · 逾期会进入提醒中心</div>
        </div>
      </div>
      <div className="card form-page" style={{ maxWidth: 820 }}>
        <div className="card-head"><div className="card-title">漏洞信息</div></div>
        <div className="card-body">
          <VulnForm members={members.map((x) => ({ id: x.id, name: x.user.name }))} today={todayCN()} />
        </div>
      </div>
    </div>
  );
}
