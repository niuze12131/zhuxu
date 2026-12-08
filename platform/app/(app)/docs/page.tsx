export const dynamic = "force-dynamic";

import { currentProject } from "@/lib/data/work-packages";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { fmtYMD } from "@/lib/format";
import { getSessionUser, projectRole } from "@/lib/auth";
import { scopedProjectIds } from "@/lib/data/scope";
import { can } from "@/lib/domain/permissions";

const CAT: Record<string, string> = {
  requirement: "需求", design: "设计", acceptance: "验收", security: "安全", weekly: "周报", other: "其他",
};

export default async function DocsPage() {
  const project = await currentProject();
  const user = await getSessionUser();
  if (!user) return null;
  const projectIds = await scopedProjectIds(user.id, user.isAdmin);
  const membership = project ? await projectRole(user.id, project.id) : null;
  const canCreate = Boolean(membership && can(membership.role, "doc.manage", { isAdmin: user.isAdmin }));
  const docs = await prisma.document.findMany({
    where: { projectId: { in: projectIds }, deletedAt: null },
    orderBy: [{ projectId: "asc" }, { category: "asc" }, { createdAt: "desc" }],
    select: { id: true, title: true, category: true, version: true, createdAt: true, project: { select: { name: true } } },
  });
  const grouped = new Map<string, typeof docs>();
  for (const d of docs) {
    const key = d.category;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(d);
  }

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">文档 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{docs.length} 份</span></h1>
          <div className="page-sub">全部项目 · 按分类归档 · 版本与更新时间可见</div>
        </div>
        {canCreate ? <div className="page-actions"><Link className="btn btn-primary btn-sm" href="/docs/new">新建文档</Link></div> : null}
      </div>

      <div className="stack" style={{ display: "grid", gap: 12 }}>
        {[...grouped.entries()].map(([cat, list]) => (
          <div className="card" key={cat}>
            <div className="card-head"><div className="card-title">{CAT[cat] ?? cat}</div><div className="right"><span className="tiny dim">{list.length} 份</span></div></div>
            <div className="card-body" style={{ padding: 0 }}>
              <table className="data">
                <thead><tr><th>文档</th><th style={{ width: 200 }}>项目</th><th style={{ width: 70 }}>版本</th><th style={{ width: 100 }} className="col-num">更新时间</th></tr></thead>
                <tbody>
                  {list.map((d) => (
                    <tr key={d.id}>
                      <td><a href={`/docs/${d.id}`}>{d.title}</a></td>
                      <td className="sm dim">{d.project.name}</td>
                      <td className="mono sm dim">v{d.version ?? "1"}</td>
                      <td className="col-num sm dim">{fmtYMD(d.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        {docs.length === 0 ? <div className="empty-state"><h3>还没有文档</h3><p>把交付物、方案与验收材料放进来，团队才有单一信息源。</p></div> : null}
      </div>
    </div>
  );
}
