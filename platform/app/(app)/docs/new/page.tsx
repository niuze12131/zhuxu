export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { DocForm } from "./form";

export default async function NewDocPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const project = await currentProject();
  if (!project) redirect("/portfolio");
  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "doc.manage", { isAdmin: user.isAdmin })) redirect("/docs?denied=create");

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title"><Link href="/docs" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 文档</Link>新建文档</h1>
          <div className="page-sub">{project.name} · 建好后在详情页上传附件，可保留历史版本</div>
        </div>
      </div>
      <div className="card form-page" style={{ maxWidth: 720 }}>
        <div className="card-head"><div className="card-title">文档信息</div></div>
        <div className="card-body"><DocForm /></div>
      </div>
    </div>
  );
}
