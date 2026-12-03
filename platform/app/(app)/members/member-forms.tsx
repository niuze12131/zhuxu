"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addMember, createInvite, removeMember } from "./actions";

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
  memberName,
}: {
  projectId: number;
  memberId: number;
  current: string;
  roles: { code: string; name: string }[];
  canManage: boolean;
  isSelf: boolean;
  isLastPm: boolean;
  memberName: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(current);
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // 服务端数据变化时（例如别人改了）同步
  useEffect(() => {
    setValue(current);
  }, [current]);

  if (!canManage) {
    return <span className="badge badge-outline">{roles.find((r) => r.code === current)?.name ?? current}</span>;
  }

  const commit = (next: string) => {
    const prev = value;
    setValue(next); // 乐观更新，立即显示新角色
    setMsg(null);
    startTransition(async () => {
      const res = await fetch("/api/members/role", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId, memberId, role: next }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setValue(prev); // 失败回滚
        setMsg({ kind: "err", text: data.error ?? "保存失败" });
        return;
      }
      setMsg({ kind: "ok", text: `${memberName} → ${roles.find((r) => r.code === next)?.name ?? next}` });
      router.refresh();
    });
  };

  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <select
        className="select"
        name="role"
        value={value}
        data-member-id={memberId}
        style={{ width: 120 }}
        onChange={(e) => commit(e.currentTarget.value)}
        disabled={isLastPm || pending}
        title={isLastPm ? "项目里至少保留一名项目经理" : undefined}
        aria-label={`${memberName} 的项目角色`}
      >
        {roles.map((r) => (
          <option key={r.code} value={r.code} disabled={isLastPm && r.code !== "pm"}>{r.name}</option>
        ))}
      </select>
      {isSelf ? <span className="tiny dim">（我）</span> : null}
      {pending ? <span className="tiny dim">保存中…</span> : null}
      {msg ? <span className="tiny" style={{ color: msg.kind === "ok" ? "var(--brand)" : "var(--red)" }}>{msg.text}</span> : null}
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

export function InviteForm({ projectId, roles }: { projectId: number; roles: { code: string; name: string }[] }) {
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
                <span className="field-label">项目角色</span>
                <select className="select" name="role" defaultValue="member">
                  {roles.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field-label">有效期（天）</span>
                <input className="input" name="days" type="number" min={1} max={30} defaultValue={7} />
              </label>
            </div>
            <div className="set-actions">
              <button className="btn btn-primary btn-sm" type="submit">生成邀请链接</button>
            </div>
            <p className="tiny dim">生成后把链接发给对方；对方用该邮箱设置密码即自动加入并激活账号。链接一次性有效。</p>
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
