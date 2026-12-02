export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { canCreateProject } from "./actions";
import { CreateProjectForm } from "./form";

export default async function NewProjectPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!(await canCreateProject(user.id, user.isAdmin))) redirect("/portfolio?denied=create");

  const [users, lastProject] = await Promise.all([
    prisma.user.findMany({ where: { disabledAt: null }, orderBy: { id: "asc" }, select: { id: true, name: true } }),
    prisma.project.findFirst({ orderBy: { code: "desc" }, select: { code: true } }),
  ]);

  const year = new Date().getFullYear();
  const seq = Number(lastProject?.code?.match(/(\d{3})$/)?.[1] ?? 0) + 1;
  const suggestedCode = `PRJ-${year}-${String(seq).padStart(3, "0")}`;

  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const plusDays = (n: number) => iso(new Date(today.getTime() + n * 86400000));

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">
            <Link href="/portfolio" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 项目总览</Link>
            新建项目
          </h1>
          <div className="page-sub">创建后你会以项目经理身份加入，并自动切换为「当前项目」</div>
        </div>
      </div>

      <div className="card" style={{ maxWidth: 760 }}>
        <div className="card-head"><div className="card-title">基本信息</div></div>
        <div className="card-body">
          <CreateProjectForm
            users={users}
            suggestedCode={suggestedCode}
            today={iso(today)}
            plus90={plusDays(90)}
            defaultManagerId={user.id}
          />
        </div>
      </div>
    </div>
  );
}
