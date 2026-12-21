export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject, listWorkPackages } from "@/lib/data/work-packages";
import { getSessionUser, projectRole } from "@/lib/auth";
import { isOrgVisible } from "@/lib/data/scope";
import { fmtMD } from "@/lib/format";
import { isOverdueCN } from "@/lib/date";
import { WorkPackageFilters } from "./filters";
import { ViewsMenu } from "./views-menu";
import { BulkBar } from "./bulk-bar";
import { ColumnSettings } from "./columns";
import { PeekDrawer } from "./peek";
import { restoreWorkPackage } from "./[id]/collab-actions";
import { ExportMenu } from "@/components/export-menu";
import Link2 from "next/link";
import { readColumns } from "./columns-action";
import { listSavedViews, BUILTIN_VIEWS } from "@/lib/data/views";

export default async function WorkPackagesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; assignee?: string; q?: string; page?: string; size?: string; peek?: string; deleted?: string }>;
}) {
  const sp = await searchParams;
  const project = await currentProject();
  if (!project) return <div className="empty-state"><h3>还没有项目</h3></div>;

  const user = await getSessionUser();
  // 组织内公开的项目：非成员可读，但一切写操作都会被服务端拒绝
  const membership = user ? await projectRole(user.id, project.id) : null;
  const readOnlyPublic = !membership && (await isOrgVisible(project.id));
  const saved = user ? await listSavedViews(user.id) : [];
  const hiddenCols = user ? await readColumns(user.id) : [];
  const data = await listWorkPackages({
    projectId: project.id,
    status: sp.status || undefined,
    assignee: sp.assignee ? Number(sp.assignee) : undefined,
    q: sp.q || undefined,
    page: sp.page ? Number(sp.page) : 1,
    pageSize: sp.size ? Number(sp.size) : undefined,
  });

  const qs = new URLSearchParams(
    Object.entries({ status: sp.status, assignee: sp.assignee, q: sp.q, size: sp.size }).filter(([, v]) => v) as [string, string][],
  );
  const peekId = sp.peek ? Number(sp.peek) : null;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">
            工作包 <span className="badge badge-outline" style={{ fontWeight: 500 }}>共 {data.total} 条</span>
          </h1>
          <div className="page-sub">
            {readOnlyPublic ? <span className="badge badge-outline" style={{ marginRight: 8 }}>组织内公开 · 只读</span> : null}
            {project.name} · 服务端分页 · 每页 {data.size} 个顶层条目（子项随父项展示）· 最多 500</div>
        </div>
        <div className="page-actions">
          <ViewsMenu
            saved={saved.map((v) => ({ id: v.id, name: v.name, filters: v.filters }))}
            builtin={BUILTIN_VIEWS.map((v) => ({ key: v.key, name: v.name }))}
            current={{ status: sp.status, assignee: sp.assignee, q: sp.q }}
          />
          <ColumnSettings hidden={hiddenCols} />
          <ExportMenu type="wp" />
          <Link2 className="btn btn-ghost btn-sm" href="/work-packages/import">导入</Link2>
          <Link className="btn btn-primary btn-sm" href="/work-packages/new">新建工作包</Link>
        </div>
      </div>

      <WorkPackageFilters
        statuses={data.statuses.map((s) => ({ code: s.code, name: s.name }))}
        members={data.members.map((m) => ({ id: m.id, name: m.user.name }))}
        current={{ status: sp.status, assignee: sp.assignee, q: sp.q, size: sp.size }}
      />

      <BulkBar />

      <div className="table-card">
        <div className="wp-summary">
          <div className="wp-stat"><span>当前结果</span><b>{data.summary.total}</b></div>
          <div className="wp-stat"><span>进行中</span><b>{data.summary.inProgress}</b></div>
          <div className="wp-stat"><span>阻塞</span><b>{data.summary.blocked}</b></div>
          <div className="wp-stat"><span>逾期</span><b className={data.summary.overdue > 0 ? "is-late" : undefined}>{data.summary.overdue}</b></div>
          <div className="wp-stat"><span>已完成</span><b>{data.summary.done}</b></div>
        </div>
        <table className="data wp-table">
          <thead>
            <tr>
              <th style={{ width: 34 }}></th>
              <th style={{ width: 90 }}>编号</th>
              <th>工作包</th>
              <th style={{ width: 64, display: hiddenCols.includes("type") ? "none" : undefined }}>类型</th>
              <th style={{ width: 84 }}>状态</th>
              <th style={{ width: 84, display: hiddenCols.includes("assignee") ? "none" : undefined }}>负责人</th>
              <th style={{ width: 84, display: hiddenCols.includes("start") ? "none" : undefined }}>开始</th>
              <th style={{ width: 84, display: hiddenCols.includes("due") ? "none" : undefined }}>截止</th>
              <th style={{ width: 96, display: hiddenCols.includes("completed") ? "none" : undefined }}>完成时间</th>
              <th style={{ width: 132, display: hiddenCols.includes("progress") ? "none" : undefined }}>进度</th>
              <th style={{ width: 64, display: hiddenCols.includes("estimate") ? "none" : undefined }} className="col-num">预估</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((w) => {
              const overdue = isOverdueCN(w.dueDate) && w.status.code !== "done";
              return (
                <tr key={w.id}>
                  <td><span className="row-check" data-row-check={w.id} role="checkbox" aria-checked={false} aria-label={`选择 ${w.code}`} tabIndex={0} /></td>
                  <td className="mono">
                    <Link href={`/work-packages?${new URLSearchParams({ ...Object.fromEntries(qs), peek: String(w.id) }).toString()}`}>{w.code}</Link>
                  </td>
                  <td>
                    <span className="wp-tree" style={{ paddingLeft: w.depth * 20 }}>
                      {w.depth > 0 ? <span className="wp-tree-branch" aria-hidden>└</span> : null}
                      {w.hasChildren ? <span className="wp-tree-dot" aria-hidden /> : null}
                      <Link href={`/work-packages?${new URLSearchParams({ ...Object.fromEntries(qs), peek: String(w.id) }).toString()}`} className="strong">{w.subject}</Link>
                    </span>
                  </td>
                  <td><span className="badge badge-outline">{w.type.name}</span></td>
                  <td><span className={`badge ${w.status.code === "done" ? "badge-green" : w.status.code === "blocked" ? "badge-red" : "badge-blue"}`}>{w.status.name}</span></td>
                  <td className="sm">{w.assignee?.user.name ?? "—"}</td>
                  <td className="sm dim">{fmtMD(w.startDate)}</td>
                  <td className={`sm ${overdue ? "" : "dim"}`} style={overdue ? { color: "var(--red)", fontWeight: 600 } : undefined}>
                    {fmtMD(w.dueDate)}
                  </td>
                  <td className="sm dim">{w.completedAt ? fmtMD(w.completedAt) : "—"}</td>
                  <td>
                    <div className="progress-cell">
                      <div
                        className="progress"
                        role="progressbar"
                        aria-valuenow={w.progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${w.code} 完成度`}
                      >
                        <i style={{ width: `${w.progress}%` }} />
                      </div>
                      <span className="pct">{w.progress}%</span>
                    </div>
                  </td>
                  <td className="col-num sm dim">{w.estimatedHours ?? "—"}</td>
                </tr>
              );
            })}
            {data.rows.length === 0 ? (
              <tr><td colSpan={11}>
                <div className="empty-state">
                  <h3>没有匹配的工作包</h3>
                  <p>当前筛选条件下没有结果，清空筛选试试。</p>
                  <Link className="btn btn-ghost btn-sm" href="/work-packages">清空筛选</Link>
                </div>
              </td></tr>
            ) : null}
          </tbody>
        </table>
        <div className="table-foot">
          <span>共 {data.total} 条 · 第 {data.page} / {data.pageCount} 页（按顶层条目分页，子项跟随父项）</span>
          <div className="pager" style={{ marginLeft: "auto" }}>
            {Array.from({ length: data.pageCount }).map((_, i) => {
              const p = i + 1;
              const params = new URLSearchParams(qs);
              if (p > 1) params.set("page", String(p));
              return (
                <Link key={p} className={`pager-btn${p === data.page ? " is-on" : ""}`} href={`/work-packages${params.toString() ? "?" + params.toString() : ""}`}>
                  {p}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
      {sp.deleted ? (
        <div className="state-error" style={{ background: "var(--brand-50)", borderColor: "var(--brand-line)", color: "var(--brand-700)", display: "flex", alignItems: "center", gap: 10 }}>
          <span>工作包已删除。</span>
          <form action={restoreWorkPackage}>
            <input type="hidden" name="wpId" value={sp.deleted} />
            <button className="btn btn-ghost btn-sm" type="submit">撤销</button>
          </form>
        </div>
      ) : null}

      {peekId ? <PeekDrawer id={peekId} closeHref={`/work-packages${qs.toString() ? "?" + qs.toString() : ""}`} /> : null}
    </div>
  );
}
