"use client";

import { useState } from "react";
import { addMember, changeMemberRole, removeMember } from "./actions";

export function AddMemberForm({
  projectId,
  candidates,
  roles,
}: {
  projectId: number;
  candidates: { id: number; name: string; email: string }[];
  roles: { code: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title">添加成员</div>
        <div className="right">
          <button className="btn btn-ghost btn-sm" onClick={() => setOpen((v) => !v)} type="button">
            {open ? "收起" : "展开"}
          </button>
        </div>
      </div>
      {open ? (
        <div className="card-body">
        <form action={addMember} className="set-form">
          <input type="hidden" name="projectId" value={projectId} />
          <div className="set-grid">
            <label className="field">
              <span className="field-label">选择账号</span>
              <select className="select" name="userId" required disabled={candidates.length === 0}>
                {candidates.length === 0 ? <option value="">所有账号都已在项目中</option> : null}
                {candidates.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} · {u.email}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">项目角色</span>
              <select className="select" name="role" defaultValue="member">
                {roles.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">岗位（可选）</span>
              <input className="input" name="jobTitle" placeholder="例如：前端负责人" />
            </label>
          </div>
          <div className="set-actions">
            <button className="btn btn-primary btn-sm" type="submit" disabled={candidates.length === 0}>加入项目</button>
          </div>
          <p className="tiny dim">项目经理可管成员与验收；成员能编辑自己负责的对象；观察者只读。</p>
        </form>
        </div>
      ) : (
        <div className="card-body sm dim">
          把已有账号加入本项目并指定角色。当前项目共 {roles.length} 种角色可选。
        </div>
      )}
    </div>
  );
}

export function RoleCell({
  projectId,
  memberId,
  current,
  roles,
  canManage,
  isSelf,
  isLastPm,
}: {
  projectId: number;
  memberId: number;
  current: string;
  roles: { code: string; name: string }[];
  canManage: boolean;
  isSelf: boolean;
  isLastPm: boolean;
}) {
  if (!canManage) {
    return <span className="badge badge-outline">{roles.find((r) => r.code === current)?.name ?? current}</span>;
  }

  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
      <form action={changeMemberRole}>
        <input type="hidden" name="projectId" value={projectId} />
        <input type="hidden" name="memberId" value={memberId} />
        <select
          className="select"
          name="role"
          defaultValue={current}
          style={{ width: 120 }}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          disabled={isLastPm}
          title={isLastPm ? "项目里至少保留一名项目经理" : undefined}
        >
          {roles.map((r) => (
            <option key={r.code} value={r.code} disabled={isLastPm && r.code !== "pm"}>{r.name}</option>
          ))}
        </select>
      </form>
      {isSelf ? <span className="tiny dim">（我）</span> : null}
    </span>
  );
}

export function RemoveMemberButton({
  projectId,
  memberId,
  name,
  disabled,
  reason,
}: {
  projectId: number;
  memberId: number;
  name: string;
  disabled: boolean;
  reason?: string;
}) {
  const [confirming, setConfirming] = useState(false);

  if (disabled) {
    return <span className="tiny dim">{reason ?? "不可移除"}</span>;
  }

  if (!confirming) {
    return (
      <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => setConfirming(true)} type="button">
        移除
      </button>
    );
  }

  return (
    <form action={removeMember} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="memberId" value={memberId} />
      <span className="tiny" style={{ color: "var(--red)" }}>移除 {name}？</span>
      <button className="btn btn-sm" type="submit" style={{ background: "var(--red)", color: "#fff" }}>确认</button>
      <button className="btn btn-ghost btn-sm" type="button" onClick={() => setConfirming(false)}>取消</button>
    </form>
  );
}
