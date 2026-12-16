export const dynamic = "force-dynamic";

import { currentProject } from "@/lib/data/work-packages";
import { prisma } from "@/lib/db";
import { MATRIX, can } from "@/lib/domain/permissions";
import type { Action } from "@/lib/domain/permissions";
import { getSessionUser, projectRole } from "@/lib/auth";
import { AddMemberForm, InviteForm, InviteLinkBanner, RemoveMemberButton, RoleBadge } from "./member-forms";

const ROLE_NAME: Record<string, string> = { pm: "项目经理", member: "成员", viewer: "只读观察者" };
const LEVEL_LABEL: Record<string, string> = { y: "●", own: "△ 仅本人", draft: "△ 仅草稿", n: "—" };

const GROUP: { title: string; actions: Action[] }[] = [
  { title: "工作包", actions: ["project.view", "wp.create", "wp.edit", "wp.delete", "wp.changeStatus", "wp.assign", "wp.changeDates", "comment.create"] },
  { title: "台账", actions: ["risk.manage", "vuln.manage", "vuln.close", "reqbug.manage", "reqbug.close"] },
  { title: "交付与质量", actions: ["deliverable.submit", "acceptance.record", "baseline.manage", "weekly.generate"] },
  { title: "治理", actions: ["member.manage", "project.editInfo", "project.archive", "project.purge", "project.export", "admin.manage", "audit.view"] },
];

const ACTION_LABEL: Partial<Record<Action, string>> = {
  "project.view": "查看项目与工作包", "wp.create": "新建工作包", "wp.edit": "编辑工作包",
  "wp.delete": "删除工作包", "wp.changeStatus": "改状态", "wp.assign": "指派负责人",
  "wp.changeDates": "改计划日期", "comment.create": "发表评论", "risk.manage": "管理风险登记",
  "vuln.manage": "登记与编辑漏洞", "vuln.close": "关闭漏洞", "reqbug.manage": "登记与编辑需求",
  "reqbug.close": "关闭/拒绝需求", "deliverable.submit": "提交交付物", "acceptance.record": "录入验收结果",
  "baseline.manage": "创建/重建基线", "weekly.generate": "生成周报", "member.manage": "管理成员与角色",
  "project.editInfo": "改项目信息", "project.archive": "归档项目", "project.purge": "彻底删除项目", "project.export": "导出",
  "admin.manage": "管理平台设置", "audit.view": "查看审计日志",
};

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ invite?: string; email?: string }> }) {
  const project = await currentProject();
  if (!project) return null;
  const sp = await searchParams;
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, project.id) : null;
  const canManage = Boolean(membership && can(membership.role, "member.manage", { isAdmin: user?.isAdmin }));

  const members = await prisma.projectMember.findMany({
    where: { projectId: project.id },
    orderBy: { id: "asc" },
    select: { id: true, userId: true, jobTitle: true, role: { select: { code: true, name: true } }, user: { select: { name: true, email: true, isAdmin: true } } },
  });

  const memberUserIds = new Set(members.map((m) => m.userId));
  const candidates = (await prisma.user.findMany({
    where: { disabledAt: null, id: { notIn: [...memberUserIds] } },
    orderBy: { id: "asc" },
    select: { id: true, name: true, email: true },
  })).filter(() => canManage);

  const pmTotal = members.filter((m) => m.role.code === "pm").length;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">成员与权限 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{members.length} 人</span></h1>
          <div className="page-sub">三角色 · 36 行权限矩阵（服务端唯一判定出口）· 成员与项目经理同权{canManage ? " · 你可管理成员" : ""}</div>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          {sp.invite ? <InviteLinkBanner token={sp.invite} email={sp.email ?? ""} /> : null}
          {canManage ? <AddMemberForm projectId={project.id} candidates={candidates} /> : null}
          {canManage ? <InviteForm projectId={project.id} /> : null}
          <div className="card" data-project-id={project.id}>
            <div className="card-head"><div className="card-title">项目成员</div></div>
            <div className="card-body" style={{ padding: 0 }}>
              <table className="data">
                <thead>
                  <tr>
                    <th>姓名</th>
                    <th>邮箱</th>
                    <th style={{ width: 170 }}>项目角色<div className="tiny dim" style={{ fontWeight: 400 }}>由全局角色决定</div></th>
                    <th style={{ width: 120 }}>岗位</th>
                    {canManage ? <th style={{ width: 120 }} className="col-actions">操作</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => {
                    const isSelf = m.userId === user?.id;
                    const isLastPm = m.role.code === "pm" && pmTotal === 1;
                    return (
                      <tr key={m.id}>
                        <td>
                          {m.user.name}
                          {isSelf ? <span className="tiny dim">（我）</span> : null}
                          {m.user.isAdmin ? <span className="badge badge-green" style={{ marginLeft: 6 }}>平台管理员</span> : null}
                        </td>
                        <td className="mono sm dim">{m.user.email}</td>
                        <td>
                          <RoleBadge role={m.role} note={m.role.code === "pm" ? "可管理项目" : undefined} />
                        </td>
                        <td className="sm dim">{m.jobTitle ?? "—"}</td>
                        {canManage ? (
                          <td className="col-actions">
                            <RemoveMemberButton
                              projectId={project.id}
                              memberId={m.id}
                              name={m.user.name}
                              disabled={isSelf || isLastPm}
                              reason={isSelf ? "不能移除自己" : isLastPm ? "至少保留一名项目经理" : undefined}
                            />
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="tiny dim" style={{ padding: "8px 14px", borderTop: "1px solid var(--line-3)" }}>
                ● 允许 · △ 仅本人 / 仅草稿 · — 不可。成员列与项目经理列一致，观察者只读。
              </div>
            </div>
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">权限矩阵（节选）</div><div className="right"><span className="tiny dim">节选 {GROUP.reduce((n, g) => n + g.actions.length, 0)} / {Object.keys(MATRIX).length} 行 · 3 角色</span></div></div>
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
              <div className="tiny dim" style={{ padding: "8px 14px", borderTop: "1px solid var(--line-3)" }}>
                ● 允许 · △ 仅本人 / 仅草稿 · — 不可。成员列与项目经理列一致，观察者只读。
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
