export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { ReqbugForm } from "./form";

export default async function NewReqbugPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const project = await currentProject();
  if (!project) redirect("/portfolio");
  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "reqbug.manage", { isAdmin: user.isAdmin })) redirect("/reqbug?denied=create");

  const sp = await searchParams;
  const members = await prisma.projectMember.findMany({
    where: { projectId: project.id },
    orderBy: { id: "asc" },
    select: { id: true, user: { select: { name: true } } },
  });

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title"><Link href="/reqbug" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 需求登记</Link>登记需求 / 缺陷</h1>
          <div className="page-sub">{project.name} · 需求编号 REQ-NN、缺陷编号 BUG-NN 自动分配</div>
        </div>
      </div>
      <div className="card form-page" style={{ maxWidth: 820 }}>
        <div className="card-head"><div className="card-title">登记信息</div></div>
        <div className="card-body">
          <ReqbugForm
            members={members.map((x) => ({ id: x.id, name: x.user.name }))}
            defaultKind={sp.kind === "bug" ? "bug" : "requirement"}
          />
        </div>
      </div>
    </div>
  );
}
