export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { RiskForm } from "./form";

export default async function NewRiskPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const project = await currentProject();
  if (!project) redirect("/portfolio");
  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "risk.manage", { isAdmin: user.isAdmin })) redirect("/risks?denied=create");

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title"><Link href="/risks" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 风险登记</Link>登记风险</h1>
          <div className="page-sub">{project.name} · 编号按 R-NN 自动分配 · 登记后进入风险矩阵与提醒</div>
        </div>
      </div>
      <div className="card form-page" style={{ maxWidth: 780 }}>
        <div className="card-head"><div className="card-title">风险信息</div></div>
        <div className="card-body"><RiskForm /></div>
      </div>
    </div>
  );
}
