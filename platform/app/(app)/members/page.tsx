export const dynamic = "force-dynamic";

import { currentProject } from "@/lib/data/work-packages";
import { prisma } from "@/lib/db";
import { MATRIX } from "@/lib/domain/permissions";
import type { Action } from "@/lib/domain/permissions";

const ROLE_NAME: Record<string, string> = { pm: "项目经理", member: "成员", viewer: "只读观察者" };
const LEVEL_LABEL: Record<string, string> = { y: "●", own: "△ 仅本人", draft: "△ 仅草稿", n: "—" };

const GROUP: { title: string; actions: Action[] }[] = [
  { title: "工作包", actions: ["project.view", "wp.create", "wp.edit", "wp.delete", "wp.changeStatus", "wp.assign", "wp.changeDates", "comment.create"] },
  { title: "台账", actions: ["risk.manage", "vuln.manage", "vuln.close", "reqbug.manage", "reqbug.close"] },
  { title: "交付与质量", actions: ["deliverable.submit", "acceptance.record", "baseline.manage", "weekly.generate"] },
  { title: "治理", actions: ["member.manage", "project.editInfo", "project.archive", "project.export", "admin.manage", "audit.view"] },
];

const ACTION_LABEL: Partial<Record<Action, string>> = {
  "project.view": "查看项目与工作包", "wp.create": "新建工作包", "wp.edit": "编辑工作包",
  "wp.delete": "删除工作包", "wp.changeStatus": "改状态", "wp.assign": "指派负责人",
  "wp.changeDates": "改计划日期", "comment.create": "发表评论", "risk.manage": "管理风险登记",
  "vuln.manage": "登记与编辑漏洞", "vuln.close": "关闭漏洞", "reqbug.manage": "登记与编辑需求",
  "reqbug.close": "关闭/拒绝需求", "deliverable.submit": "提交交付物", "acceptance.record": "录入验收结果",
  "baseline.manage": "创建/重建基线", "weekly.generate": "生成周报", "member.manage": "管理成员与角色",
  "project.editInfo": "改项目信息", "project.archive": "归档/删除项目", "project.export": "导出",
  "admin.manage": "管理平台设置", "audit.view": "查看审计日志",
};

export default async function MembersPage() {
  const project = await currentProject();
  if (!project) return null;
  const members = await prisma.projectMember.findMany({
    where: { projectId: project.id },
    orderBy: { id: "asc" },
    select: { id: true, jobTitle: true, role: { select: { code: true, name: true } }, user: { select: { name: true, email: true } } },
  });

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">成员与权限 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{members.length} 人</span></h1>
          <div className="page-sub">三角色 · 36 行权限矩阵（服务端唯一判定出口）</div>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">项目成员</div></div>
            <div className="card-body" style={{ padding: 0 }}>
              <table className="data">
                <thead><tr><th>姓名</th><th>邮箱</th><th style={{ width: 90 }}>角色</th><th style={{ width: 120 }}>岗位</th></tr></thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td>{m.user.name}</td>
                      <td className="mono sm dim">{m.user.email}</td>
                      <td><span className={`badge ${m.role.code === "pm" ? "badge-green" : m.role.code === "member" ? "badge-blue" : "badge-gray"}`}>{ROLE_NAME[m.role.code] ?? m.role.name}</span></td>
                      <td className="sm dim">{m.jobTitle ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">权限矩阵（节选）</div><div className="right"><span className="tiny dim">{Object.keys(MATRIX).length} 行 · 3 角色</span></div></div>
            <div className="card-body" style={{ padding: 0 }}>
              <table className="data" style={{ fontSize: 11 }}>
                <thead><tr><th>操作</th><th style={{ width: 74 }}>项目经理</th><th style={{ width: 74 }}>成员</th><th style={{ width: 74 }}>观察者</th></tr></thead>
                <tbody>
                  {GROUP.flatMap((g) => [
                    <tr key={g.title}><td colSpan={4} className="tiny dim" style={{ background: "var(--canvas-2)" }}>{g.title}</td></tr>,
                    ...g.actions.map((a) => (
                      <tr key={a}>
                        <td>{ACTION_LABEL[a] ?? a}</td>
                        {MATRIX[a].map((lv, i) => <td key={i} className="sm">{LEVEL_LABEL[lv]}</td>)}
                      </tr>
                    )),
                  ])}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
