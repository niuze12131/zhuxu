export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { scopedProjectIds } from "@/lib/data/scope";
import { teamWorkload } from "@/lib/data/workload";

const STATE: Record<string, { label: string; badge: string }> = {
  overload: { label: "超载", badge: "badge-red" },
  full: { label: "满载", badge: "badge-amber" },
  normal: { label: "正常", badge: "badge-green" },
  idle: { label: "空闲", badge: "badge-gray" },
};

export default async function WorkloadPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  // 跨项目视图，仅项目经理（全局 PM）或平台管理员可见
  if (user.globalRole !== "pm" && !user.isAdmin) redirect("/dashboard?denied=workload");

  const ids = await scopedProjectIds(user.id, user.isAdmin);
  const { rows, weekLabels, byProject, weekTotal, overloaded, capacity } = await teamWorkload(ids);
  const projectTotal = byProject.reduce((s, p) => s + p.hours, 0);

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">团队负载 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{rows.length} 人</span></h1>
          <div className="page-sub">
            跨项目 · 按工作包计划工时均摊到自然周 · 产能 {capacity} h/周/人 · 本周合计 {weekTotal} h · 超载 {overloaded} 人
          </div>
          <div className="tiny dim" style={{ marginTop: 6 }}>口径：只统计已填写「预估工时」且未删除的工作包；按计划起止日把工时均摊到工作日，产能按 40 小时/周。</div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div className="card-title">成员周负载</div>
          <div className="right"><span className="tiny dim">利用率 = 本周分配 ÷ {capacity} h · ≥95% 超载 / ≥60% 满载 / &lt;60% 空闲</span></div>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          <table className="data">
            <thead>
              <tr>
                <th>成员</th>
                <th style={{ width: 110 }}>项目角色</th>
                {weekLabels.map((w, i) => (
                  <th key={w} className="col-num" style={{ width: 88 }}>
                    {i === 0 ? `本周（${w}）` : w}
                  </th>
                ))}
                <th className="col-num" style={{ width: 84 }}>4 周合计</th>
                <th className="col-num" style={{ width: 80 }}>利用率</th>
                <th style={{ width: 80 }}>状态</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={9} className="sm dim">可见范围内还没有成员</td></tr>
              ) : null}
              {rows.map((r) => {
                const st = STATE[r.state];
                return (
                  <tr key={r.userId}>
                    <td>
                      {r.name}
                      <div className="tiny dim">{r.jobTitle ?? (r.projects.map((p) => p.name).join(" · ") || "—")}</div>
                    </td>
                    <td><span className={`badge ${r.roleName === "项目经理" ? "badge-green" : r.roleName === "成员" ? "badge-blue" : "badge-gray"}`}>{r.roleName}</span></td>
                    {r.weeks.map((h, i) => (
                      <td key={i} className="col-num" style={{ fontWeight: i === 0 ? 600 : 400, color: i === 0 && h > capacity ? "var(--red)" : undefined }}>
                        {h ? h : "—"}
                      </td>
                    ))}
                    <td className="col-num">{r.total ? r.total : "—"}</td>
                    <td className="col-num" style={{ color: r.utilization >= 95 ? "var(--red)" : undefined }}>{r.utilization}%</td>
                    <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div className="card-title">本周按项目拆分</div>
          <div className="right"><span className="tiny dim">合计 {projectTotal} h</span></div>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          <table className="data">
            <thead><tr><th>项目</th><th className="col-num" style={{ width: 120 }}>本周分配 (h)</th><th className="col-num" style={{ width: 100 }}>占比</th></tr></thead>
            <tbody>
              {byProject.length === 0 ? <tr><td colSpan={3} className="sm dim">本周暂无计划分配</td></tr> : null}
              {byProject.map((p) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td className="col-num">{p.hours}</td>
                  <td className="col-num sm dim">{projectTotal ? Math.round((p.hours / projectTotal) * 100) : 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="tiny dim" style={{ marginTop: 10 }}>
        口径：只统计有预估工时的工作包，按起止日期均摊到自然周；同一人在多个项目的分配相加后再比产能，不按项目各算一次。
      </p>
    </div>
  );
}
