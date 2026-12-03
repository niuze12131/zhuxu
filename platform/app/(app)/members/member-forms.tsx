"use client";

import { useState } from "react";
import { addMember, createInvite, removeMember } from "./actions";

export function AddMemberForm({
  projectId,
  candidates,
}: {
  projectId: number;
  candidates: { id: number; name: string; email: string }[];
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
            <div className="field">
              <span className="field-label">项目角色</span>
              <div className="input" style={{ background: "var(--canvas)", color: "var(--text-2)", display: "flex", alignItems: "center" }}>
                由账号的全局角色决定
              </div>
            </div>
            <label className="field">
              <span className="field-label">岗位（可选）</span>
              <input className="input" name="jobTitle" placeholder="例如：前端负责人" />
            </label>
          </div>
          <div className="set-actions">
            <button className="btn btn-primary btn-sm" type="submit" disabled={candidates.length === 0}>加入项目</button>
          </div>
          <p className="tiny dim">项目角色跟随账号的全局角色（项目经理 / 成员），在「平台设置 → 成员与权限」里调整。</p>
        </form>
        </div>
      ) : (
        <div className="card-body sm dim">
          把已有账号加入本项目；项目角色按对方的全局角色自动确定。
        </div>
      )}
    </div>
  );
}

export function RoleBadge({ role, note }: { role: { code: string; name: string }; note?: string }) {
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <span className={`badge ${role.code === "pm" ? "badge-green" : role.code === "member" ? "badge-blue" : "badge-gray"}`}>
        {role.name}
      </span>
      {note ? <span className="tiny dim">{note}</span> : null}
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

export function InviteForm({ projectId }: { projectId: number }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title">邀请新成员</div>
        <div className="right">
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => setOpen((v) => !v)}>{open ? "收起" : "展开"}</button>
        </div>
      </div>
      {open ? (
        <div className="card-body">
          <form action={createInvite} className="set-form">
            <input type="hidden" name="projectId" value={projectId} />
            <div className="set-grid">
              <label className="field">
                <span className="field-label">对方邮箱</span>
                <input className="input" name="email" type="email" placeholder="name@company.com" required />
              </label>
              <label className="field">
                <span className="field-label">有效期（天）</span>
                <input className="input" name="days" type="number" min={1} max={30} defaultValue={7} />
              </label>
            </div>
            <div className="set-actions">
              <button className="btn btn-primary btn-sm" type="submit">生成邀请链接</button>
            </div>
            <p className="tiny dim">对方设置密码后自动加入并激活账号；项目角色按其全局角色自动确定。链接一次性有效。</p>
          </form>
        </div>
      ) : (
        <div className="card-body sm dim">对方还没有账号时用这里：生成一次性邀请链接，设置密码后自动加入项目。</div>
      )}
    </div>
  );
}

export function InviteLinkBanner({ token, email }: { token: string; email: string }) {
  const path = `/invite/${token}`;
  const [href, setHref] = useState("");

  if (typeof window !== "undefined" && !href) {
    setHref(`${window.location.origin}${path}`);
  }

  return (
    <div className="card" style={{ borderColor: "var(--brand)" }}>
      <div className="card-head"><div className="card-title">邀请链接已生成</div><div className="right"><span className="tiny dim">一次性 · {email}</span></div></div>
      <div className="card-body" style={{ display: "grid", gap: 8 }}>
        <input className="input mono" readOnly value={href || path} />
        <div className="set-actions">
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            onClick={() => navigator.clipboard?.writeText(href || path)}
          >
            复制链接
          </button>
          <a className="btn btn-ghost btn-sm" href={path} target="_blank" rel="noreferrer">打开</a>
          <span className="tiny dim">对方用 {email} 设置密码后自动加入项目并激活账号</span>
        </div>
      </div>
    </div>
  );
}
