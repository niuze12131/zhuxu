"use client";

import { useActionState, useState } from "react";
import { removeAvatar, saveProfile, uploadAvatar, type FormState } from "./actions";

export function ProfileCard({
  profile,
  isAdmin,
}: {
  profile: { name: string; email: string; username: string | null; phone: string | null; jobTitle: string | null; avatarUrl: string | null };
  isAdmin: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProfile, {});
  const [avatarState, avatarAction, avatarPending] = useActionState<FormState, FormData>(uploadAvatar, {});
  const [preview, setPreview] = useState<string | null>(null);

  return (
    <>
      <div className="card">
        <div className="card-head">
          <div className="card-title">个人资料</div>
          <div className="right"><span className="tiny dim">姓名、头像与联系方式</span></div>
        </div>
        <div className="card-body">
          <div className="avatar-row">
            <div className="avatar-big">
              {preview || profile.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview ?? profile.avatarUrl!} alt="头像" />
              ) : (
                <span>{profile.name.slice(0, 1)}</span>
              )}
            </div>
            <form action={avatarAction} className="avatar-actions">
              <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
                选择图片
                <input
                  type="file"
                  name="avatar"
                  accept="image/png,image/jpeg,image/webp"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = e.currentTarget.files?.[0];
                    setPreview(f ? URL.createObjectURL(f) : null);
                  }}
                />
              </label>
              <button className="btn btn-primary btn-sm" type="submit" disabled={avatarPending}>
                {avatarPending ? "上传中…" : "保存头像"}
              </button>
              {profile.avatarUrl ? (
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => { setPreview(null); void removeAvatar(); }}>
                  移除
                </button>
              ) : null}
              <span className="tiny dim">PNG / JPG / WebP，≤ 5MB</span>
            </form>
          </div>
          {avatarState.error ? <div className="state-error" style={{ marginTop: 10 }}><span>{avatarState.error}</span></div> : null}
          {avatarState.ok ? <div className="tiny" style={{ color: "var(--brand)", marginTop: 8 }}>{avatarState.message}</div> : null}

          <form action={action} className="set-form" style={{ marginTop: 16 }}>
            <div className="set-grid">
              <label className="field">
                <span className="field-label">姓名</span>
                <input className="input" name="name" defaultValue={profile.name} required />
              </label>
              <label className="field">
                <span className="field-label">登录用户名</span>
                <input className="input mono" value={profile.username ?? "（未设置，仅邮箱登录）"} readOnly style={{ background: "var(--canvas)" }} />
              </label>
              <label className="field">
                <span className="field-label">登录邮箱</span>
                <input className="input" name="email" type="email" defaultValue={profile.email} required />
              </label>
              <label className="field">
                <span className="field-label">手机号（可选）</span>
                <input className="input" name="phone" defaultValue={profile.phone ?? ""} placeholder="138 0000 0000" />
              </label>
              <label className="field">
                <span className="field-label">岗位（可选）</span>
                <input className="input" name="jobTitle" defaultValue={profile.jobTitle ?? ""} placeholder="例如：项目经理" />
              </label>
              {isAdmin ? (
                <label className="field">
                  <span className="field-label">当前密码（改邮箱时必填）</span>
                  <input className="input" name="currentPassword" type="password" autoComplete="current-password" placeholder="仅管理员换绑邮箱时需要" />
                </label>
              ) : null}
            </div>
            {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
            {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>{state.message}</div> : null}
            <div className="set-actions">
              <span className="tiny dim">修改后立即生效，登录邮箱变更需管理员填写当前密码。</span>
              <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? "保存中…" : "保存资料"}</button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
